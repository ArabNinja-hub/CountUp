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
import { homeCopy } from '../i18n/screenText';
import { homeExtra } from '../i18n/extraCopy';
import { industryMetricHints, metricLabels, type MetricId } from '../config/industryExperience';
import { useIndustry } from '../services/industryStore';

/**
 * Plain, action-first shop overview.
 * A new shop sees three short steps; a busy shop sees today's money and a
 * clear four-step daily flow. Detailed numbers stay one tap away.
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
    expenses,
    language,
    subscription,
  } = useShop();
  const readOnly = subscription ? subscription.canRecordSales === false : false;
  const h = { ...(homeCopy[language] ?? homeCopy.en), ...(homeExtra[language] ?? homeExtra.en) };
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
  const { industry } = useIndustry(shop?.id);
  const experience = language === 'en' ? industry : null;

  const itemsSoldToday = todaySales.reduce(
    (sum, sale) => sum + sale.items.reduce((count, line) => count + line.quantity, 0),
    0
  );
  const expensesToday = (expenses ?? [])
    .filter((expense) => localDateKey(new Date(expense.createdAt)) === today)
    .reduce((sum, expense) => sum + expense.amount, 0);
  const stockValueAtCost = items
    .filter((item) => !item.isDeleted)
    .reduce(
      (sum, item) => sum + (item.buyingPriceKnown === false ? 0 : item.buyingPrice) * item.quantity,
      0
    );

  const metricValues: Record<MetricId, { value: number; money: boolean }> = {
    revenue: { value: totals.sales, money: true },
    orders: { value: todaySales.length, money: false },
    items_sold: { value: itemsSoldToday, money: false },
    customers_served: { value: todaySales.length, money: false },
    money_received: { value: totals.moneyReceived, money: true },
    outstanding: { value: totals.outstanding, money: true },
    low_stock: { value: low.length, money: false },
    expenses: { value: expensesToday, money: true },
    stock_value: { value: stockValueAtCost, money: true },
    profit: { value: totals.profit, money: true },
  };
  const showMetricValue = (id: MetricId) => {
    if (id === 'profit' && totals.sales > 0 && !hasKnownProfit) return '—';
    const metric = metricValues[id];
    return metric.money ? formatKwacha(metric.value) : String(metric.value);
  };

  return (
    <div className="space-y-6">
      <header className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-4 overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-br from-white via-white to-emerald-50/80 p-5 shadow-[0_8px_28px_rgba(15,54,42,0.04)] sm:p-7">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            {h.welcome(shop?.name || 'back')}
          </h1>
          <p className="mt-2 text-sm font-medium text-slate-500">
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>
        <div
          className={`flex min-h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold ${
            !isOnline
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : pendingSyncCount
                ? 'border-sky-200 bg-sky-50 text-sky-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
          aria-live="polite"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              !isOnline ? 'bg-amber-500' : pendingSyncCount ? 'bg-sky-500' : 'bg-emerald-500'
            }`}
          />
          <span className="font-semibold">
            {!isOnline
              ? h.offline
              : pendingSyncCount
                ? h.waitingSync(pendingSyncCount)
                : h.allSynced}
          </span>
        </div>
      </header>

      {conflicts.length > 0 && (
        <button
          onClick={() => setActiveTab('stock')}
          className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 text-left text-sm text-amber-950"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-800" />
          <span className="flex-1">{h.recount(conflicts.length)}</span>
          <span className="font-semibold">{h.reviewStock}</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>
      )}

      {experience && (
        <section
          aria-label={`${experience.workspaceLabel} tips`}
          className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.035)]"
        >
          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
            {experience.workspaceLabel}
          </p>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
            {experience.tips.map((tip) => (
              <li key={tip} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isNewShop && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
          <h2 className="text-base font-semibold text-slate-950">
            {experience ? experience.addItemLabel : h.firstProduct}
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">{h.stockReady}</p>
          <ol className="mt-3 space-y-2">
            {[
              { step: '1', text: experience?.addItemHint ?? h.step1 },
              { step: '2', text: experience?.sellHint ?? h.step2 },
              { step: '3', text: h.step3 },
            ].map(({ step, text }) => (
              <li key={step} className="flex items-start gap-2 text-sm text-slate-700">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-[11px] font-bold text-white">
                  {step}
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
          {!readOnly && (
            <button
              onClick={onAddProduct}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900"
            >
              <Plus className="h-4 w-4" /> {experience ? experience.addItemLabel : h.addProduct}
            </button>
          )}
        </section>
      )}

      <section aria-labelledby="home-actions-title">
        <div className="mb-3">
          <h2 id="home-actions-title" className="text-base font-semibold text-slate-950">
            {h.dailyTitle}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">{h.dailyHint}</p>
        </div>
        <ol className={`grid gap-3 sm:grid-cols-2 ${readOnly ? '' : 'lg:grid-cols-4'}`}>
          {[
            ...(readOnly
              ? []
              : [
                  {
                    step: '1',
                    label: experience ? experience.addItemLabel : h.addProductShort,
                    hint: experience ? experience.addItemHint : h.stepAddHint,
                    icon: Plus,
                    run: onAddProduct,
                    primary: false,
                  },
                  {
                    step: '2',
                    label: experience ? experience.sellLabel : h.recordSale,
                    hint: experience ? experience.sellHint : h.stepSellHint,
                    icon: ShoppingBag,
                    run: () => setActiveTab('sell'),
                    primary: true,
                  },
                ]),
            {
              step: readOnly ? '1' : '3',
              label: h.viewCredit,
              hint: h.stepCreditHint,
              icon: BookUser,
              run: () => setActiveTab('credit'),
              primary: false,
            },
            {
              step: readOnly ? '2' : '4',
              label: h.viewReports,
              hint: h.stepReportHint,
              icon: BarChart3,
              run: () => setActiveTab('reports'),
              primary: false,
            },
          ].map(({ step, label, hint, icon: Icon, run, primary }) => (
            <li key={label}>
              <button
                onClick={run}
                className={`flex h-full min-h-[92px] w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 ${
                  primary
                    ? 'border-emerald-900 bg-gradient-to-br from-emerald-800 to-emerald-950 text-white shadow-[0_8px_20px_rgba(6,78,59,0.16)] hover:from-emerald-900'
                    : 'border-slate-200/80 bg-white text-slate-800 shadow-[0_4px_18px_rgba(15,23,42,0.035)] hover:border-emerald-300 hover:bg-emerald-50/40'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                    primary ? 'bg-white text-emerald-900' : 'bg-emerald-100 text-emerald-900'
                  }`}
                  aria-hidden="true"
                >
                  {step}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-extrabold">
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </span>
                  <span
                    className={`mt-1 block text-xs leading-snug ${
                      primary ? 'text-emerald-50' : 'text-slate-500'
                    }`}
                  >
                    {hint}
                  </span>
                </span>
                <ArrowRight
                  className={`mt-1 h-4 w-4 shrink-0 ${primary ? 'text-emerald-100' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="home-summary-title">
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="home-summary-title" className="text-base font-semibold text-slate-950">
              {h.today}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">{h.salesRecorded(todaySales.length)}</p>
          </div>
          <button
            onClick={() => setActiveTab('reports')}
            className="inline-flex min-h-10 items-center gap-1 text-xs font-bold text-emerald-800 hover:text-emerald-950"
          >
            {h.openReport} <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {experience ? (
            industry.metrics.map((metricId, index) => (
              <div
                key={metricId}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.035)]"
              >
                <p className="text-xs font-semibold text-slate-600">
                  {metricLabels[metricId][language]}
                </p>
                <p
                  className={`mt-1 break-words font-extrabold tracking-tight tabular-nums ${
                    index === 0 ? 'text-3xl text-slate-950' : 'text-2xl text-slate-900'
                  }`}
                >
                  {showMetricValue(metricId)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {industryMetricHints[metricId][language]}
                </p>
              </div>
            ))
          ) : (
            <>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
                <p className="text-xs font-semibold text-slate-600">{h.sales}</p>
                <p className="mt-1 break-words text-3xl font-extrabold tracking-tight tabular-nums text-slate-950">
                  {formatKwacha(totals.sales)}
                </p>
                <p className="mt-1 text-xs text-slate-500">{h.soldToday}</p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.035)]">
                <p className="text-xs font-semibold text-slate-600">{h.moneyReceived}</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                  {formatKwacha(totals.moneyReceived)}
                </p>
                <p className="mt-1 text-xs text-slate-500">{h.cashMomoToday}</p>
              </div>
            </>
          )}
        </div>

        <details className="group mt-2 rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-semibold text-slate-700 [&::-webkit-details-marker]:hidden">
            {h.moreNumbers}
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
          </summary>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-4 border-t border-slate-100 px-4 py-4">
            <div className="col-span-2">
              <dt className="text-xs font-medium text-slate-500">{h.cashAndMomo}</dt>
              <dd className="mt-1 space-y-0.5 text-xs leading-4 text-slate-500">
                <p>
                  {h.cash} {formatKwacha(totals.cashReceived)} · {h.momo}{' '}
                  {formatKwacha(totals.momoReceived)}
                </p>
                <p>
                  {h.creditSales} {formatKwacha(totals.creditSales)} · {h.repayments}{' '}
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
                  {h.creditOutstanding}
                </button>
              </dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-amber-900">
                {formatKwacha(totals.outstanding)}
              </dd>
              <p className="mt-0.5 text-xs text-slate-500">{h.customersOwe(owingCustomers)}</p>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">{h.grossProfit}</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
                {totals.sales === 0 || hasKnownProfit ? formatKwacha(totals.profit) : '—'}
              </dd>
              <p className="mt-0.5 text-xs text-slate-500">
                {hasKnownProfit
                  ? totals.missingCostRevenue > 0
                    ? h.partialCosts
                    : h.beforeExpenses
                  : totals.sales > 0
                    ? h.addBuyingPrices
                    : h.noSalesYet}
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
              {h.lowStock} <span className="text-sm font-medium text-slate-500">{low.length}</span>
            </h2>
            <button
              onClick={() => setActiveTab('stock')}
              className="inline-flex min-h-10 items-center gap-1 text-xs font-bold text-emerald-800 hover:text-emerald-950"
            >
              {h.viewStock} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200/90 bg-white px-4 shadow-xs">
            {low.slice(0, 5).map((item) => (
              <li
                key={item.id}
                className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="min-w-0 truncate font-medium text-slate-800">
                  {item.name}
                  {item.unitLabel ? ` · ${item.unitLabel}` : ''}
                </span>
                <span className="shrink-0 font-semibold text-amber-800">
                  {h.left(item.quantity)}
                </span>
              </li>
            ))}
          </ul>
          {low.length > 5 && (
            <p className="mt-2 text-xs text-slate-500">{h.moreInStock(low.length - 5)}</p>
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
              <Clock3 className="h-4 w-4 text-slate-500" /> {h.recent}
            </h2>
            <button
              onClick={() => setActiveTab('reports')}
              className="inline-flex min-h-10 items-center gap-1 text-xs font-bold text-emerald-800 hover:text-emerald-950"
            >
              {h.allReports} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200/90 bg-white px-4 shadow-xs">
            {latestActivity.map((activity) => (
              <RecentActivity key={`${activity.kind}-${activity.record.id}`} activity={activity} />
            ))}
          </ul>
        </section>
      )}

      <button
        onClick={onOpenHelp}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100"
      >
        <BookOpen className="h-4 w-4" /> {h.needHand} <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

type RecentActivityEntry =
  { kind: 'sale'; record: Sale } | { kind: 'payment'; record: CreditPayment };

const RecentActivity: React.FC<{ activity: RecentActivityEntry }> = ({ activity }) => {
  const { language } = useShop();
  const h = homeCopy[language] ?? homeCopy.en;
  const isPayment = activity.kind === 'payment';
  const mode = isPayment
    ? `${h.repayment} · ${activity.record.paymentMethod === 'momo' ? h.mobileMoney : h.cash}`
    : activity.record.paymentType === 'momo'
      ? h.mobileMoneySale
      : activity.record.paymentType === 'credit'
        ? h.creditSale
        : h.cashSale;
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
    : activity.record.customerName || h.items(activity.record.itemsCount);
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
