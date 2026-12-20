import React, { useMemo, useState } from 'react';
import {
  Activity,
  LogOut,
  AlertTriangle,
  Ban,
  CalendarPlus,
  CheckCircle,
  Clock3,
  CreditCard,
  KeyRound,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import { SUBSCRIPTION_PLAN_TERMS } from '../../shared/subscriptionPlans';
import { getSubscriptionInfo } from '../config/plans';
import { useShop } from '../context/ShopContext';
import type {
  LedgerReconciliationReport,
  PlatformAlertRow,
  SubscriptionReconciliationReport,
} from '../data';
import { ManualPaymentNetwork, Shop, SubscriptionPayment } from '../types';
import { useToast } from './Toast';

interface AdminScreenProps {
  onBack: () => void;
  exitLabel?: string;
}

type PaymentFilter = 'all' | 'pending' | 'approved' | 'rejected';

type AdminSection = 'overview' | 'reconciliation' | 'payments' | 'shops';

const money = (ngwee: number) => `K ${(ngwee / 100).toFixed(2)}`;
/** Names typed on a phone may differ in case, spaces, or curly apostrophes. */
const normalizeShopNameConfirm = (value: string) =>
  value
    .trim()
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase();
const dateTime = (value?: number) =>
  value && Number.isFinite(value) ? new Date(value).toLocaleString() : '—';
const networkName = (network: ManualPaymentNetwork) =>
  network === 'mtn' ? 'MTN Mobile Money' : 'Airtel Money';

const alertCategoryLabel = (category: PlatformAlertRow['category']): string => {
  switch (category) {
    case 'sms_cap':
      return 'SMS cap';
    case 'sms_abuse':
      return 'SMS abuse';
    case 'sync_failure':
      return 'Failed sync batch';
    case 'reconcile_diff':
      return 'Reconcile difference';
    case 'client_error':
      return 'Client error';
    case 'sync_note':
      return 'Offline sync note';
    default:
      return 'Security';
  }
};

export const AdminScreen: React.FC<AdminScreenProps> = ({ onBack, exitLabel = 'Exit admin' }) => {
  const {
    allShops,
    shop,
    adminExtendShop,
    adminToggleDeactivate,
    adminDeleteShop,
    adminResetPinLockout,
    adminInitiatePinReset,
    adminReconcileLedgers,
    adminReconcileSubscriptions,
    adminResolvePlatformAlert,
    adminRefreshPlatformAlerts,
    platformAlerts,
    subscriptionPayments,
    reviewSubscriptionPayment,
  } = useShop();
  const { notify } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [reconciliationReport, setReconciliationReport] =
    useState<LedgerReconciliationReport | null>(null);
  const [isReconciling, setIsReconciling] = useState(false);
  const [subscriptionReconciliationReport, setSubscriptionReconciliationReport] =
    useState<SubscriptionReconciliationReport | null>(null);
  const [isReconcilingSubscriptions, setIsReconcilingSubscriptions] = useState(false);
  const [isRefreshingAlerts, setIsRefreshingAlerts] = useState(false);
  const [resolvingAlertId, setResolvingAlertId] = useState<string | null>(null);
  const [shopFilter, setShopFilter] = useState<
    | 'all'
    | 'active'
    | 'trial'
    | 'trial_expired'
    | 'pending_payment'
    | 'expired'
    | 'rejected'
    | 'suspended'
  >('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('pending');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [resettingLockoutShopId, setResettingLockoutShopId] = useState<string | null>(null);
  const [securityActionMode, setSecurityActionMode] = useState<'lockout' | 'pin_reset_72h'>(
    'lockout'
  );
  const [identityCheckNote, setIdentityCheckNote] = useState('');
  const [isUpdating, setIsUpdating] = useState<string | null>(null);
  const [deletingShopId, setDeletingShopId] = useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');

  const shopList = useMemo(() => {
    let list = [...allShops];
    if (shop && !list.some((entry) => entry.id === shop.id)) list.push(shop);
    const queryText = searchQuery.trim().toLowerCase();
    if (queryText) {
      list = list.filter(
        (entry) =>
          entry.name.toLowerCase().includes(queryText) ||
          entry.ownerPhone.includes(queryText) ||
          entry.id.toLowerCase().includes(queryText)
      );
    }
    if (shopFilter !== 'all') {
      list = list.filter((entry) => {
        const status = getSubscriptionInfo(
          entry.createdAt,
          entry.planExpiryDate,
          entry.planStatus,
          entry.isDeactivated,
          entry.salesAccessUntilMs,
          undefined,
          entry.planExpiryAtMs
        ).status;
        return shopFilter === 'active' ? status === 'active' : status === shopFilter;
      });
    }
    return list;
  }, [allShops, shop, searchQuery, shopFilter]);

  const stats = useMemo(() => {
    let trial = 0;
    let active = 0;
    let pending = 0;
    let expired = 0;
    let suspended = 0;
    for (const entry of allShops) {
      const result = getSubscriptionInfo(
        entry.createdAt,
        entry.planExpiryDate,
        entry.planStatus,
        entry.isDeactivated,
        entry.salesAccessUntilMs,
        undefined,
        entry.planExpiryAtMs
      );
      if (result.status === 'trial') trial++;
      else if (result.status === 'active') active++;
      else if (result.status === 'pending_payment') pending++;
      else if (result.status === 'suspended') suspended++;
      else expired++;
    }
    return {
      total: allShops.length,
      trial,
      active,
      pending,
      expired,
      suspended,
      receivedNgwee: subscriptionPayments
        .filter((payment) => payment.status === 'approved')
        .reduce((sum, payment) => sum + payment.amountNgwee, 0),
    };
  }, [allShops, subscriptionPayments]);

  const visiblePayments = useMemo(() => {
    const queryText = paymentSearch.trim().toLowerCase();
    return subscriptionPayments.filter((payment) => {
      if (paymentFilter !== 'all' && payment.status !== paymentFilter) return false;
      if (!queryText) return true;
      return [
        payment.shopNameSnapshot,
        payment.shopId,
        payment.transactionReference,
        payment.payerPhone,
        payment.ownerUid,
      ].some((value) => value.toLowerCase().includes(queryText));
    });
  }, [subscriptionPayments, paymentFilter, paymentSearch]);

  const handleReview = async (payment: SubscriptionPayment, decision: 'approve' | 'reject') => {
    if (decision === 'reject' && rejectionReason.trim().length < 3) {
      notify('Add a reason before rejecting', { kind: 'error' });
      return;
    }
    setIsUpdating(payment.id);
    try {
      await reviewSubscriptionPayment({
        paymentId: payment.id,
        decision,
        operationId: `review:${payment.id}:${decision}`,
        ...(decision === 'reject' ? { reason: rejectionReason.trim() } : {}),
      });
      notify(
        decision === 'approve' ? 'Payment approved; subscription activated' : 'Payment rejected',
        {
          kind: 'success',
          detail:
            decision === 'approve'
              ? 'The transaction, subscription dates and review action have been recorded.'
              : 'The payment remains in history with the rejection reason.',
        }
      );
      setRejectingId(null);
      setRejectionReason('');
    } catch (error) {
      notify('Could not review payment', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setIsUpdating(null);
    }
  };

  const handleExtend = async (target: Shop) => {
    const input = window.prompt(`Add subscription days for ${target.name} (1–3,650):`, '30');
    if (input === null) return;
    const days = Number(input);
    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      notify('Enter a whole number from 1 to 3,650 days', { kind: 'error' });
      return;
    }
    setIsUpdating(target.id);
    try {
      await adminExtendShop(target.id, days);
      notify(`+${days} days added to ${target.name}`, { kind: 'success' });
    } catch (error) {
      notify('Could not extend that subscription', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setIsUpdating(null);
    }
  };

  const handleSuspend = async (target: Shop) => {
    const action = target.isDeactivated ? 'reactivate' : 'suspend';
    if (!window.confirm(`Are you sure you want to ${action} ${target.name}?`)) return;
    setIsUpdating(target.id);
    try {
      await adminToggleDeactivate(target.id);
      notify(target.isDeactivated ? `${target.name} reactivated` : `${target.name} suspended`, {
        kind: 'success',
        detail: 'The shop can still view existing records; suspension blocks new sales.',
      });
    } catch (error) {
      notify('Could not change shop status', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setIsUpdating(null);
    }
  };

  const handleDeleteShop = async (target: Shop) => {
    if (
      normalizeShopNameConfirm(deleteConfirmation) !== normalizeShopNameConfirm(target.name) ||
      isUpdating !== null
    )
      return;
    setIsUpdating(target.id);
    try {
      await adminDeleteShop(target.id, deleteReason);
      setDeletingShopId(null);
      setDeleteConfirmation('');
      setDeleteReason('');
      notify(`${target.name} deleted`, { kind: 'success' });
    } catch (error) {
      notify('Could not delete shop', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setIsUpdating(null);
    }
  };

  const handleResetPinLockout = async (target: Shop) => {
    const cleanNote = identityCheckNote.trim();
    if (cleanNote.length < 10) {
      notify('Enter an identity check note of at least 10 characters', { kind: 'error' });
      return;
    }
    setIsUpdating(target.id);
    try {
      await adminResetPinLockout(target.id, cleanNote);
      setResettingLockoutShopId(null);
      setIdentityCheckNote('');
      notify(`PIN lockout reset for ${target.name}`, {
        kind: 'success',
        detail:
          'Recorded in platform audit. The shop’s existing device will see a security alert on next sync.',
      });
    } catch (error) {
      notify('Could not reset PIN lockout', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setIsUpdating(null);
    }
  };

  const handleInitiatePinReset72h = async (target: Shop) => {
    const cleanNote = identityCheckNote.trim();
    if (cleanNote.length < 10) {
      notify('Enter an identity check note of at least 10 characters', { kind: 'error' });
      return;
    }
    setIsUpdating(target.id);
    try {
      const { availableAt } = await adminInitiatePinReset(target.id, cleanNote);
      setResettingLockoutShopId(null);
      setIdentityCheckNote('');
      notify(`72-hour PIN reset initiated for ${target.name}`, {
        kind: 'success',
        detail: `Warning SMS sent to ${target.ownerPhone} and device notice posted. Owner can set a new PIN after ${new Date(availableAt).toLocaleString()}.`,
      });
    } catch (error) {
      notify('Could not initiate 72-hour PIN reset', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setIsUpdating(null);
    }
  };

  const handleRunReconciliation = async () => {
    setIsReconciling(true);
    try {
      const report = await adminReconcileLedgers(null);
      setReconciliationReport(report);
      if (report.total_differences === 0) {
        notify('All shop ledgers reconciled (0 differences)', {
          kind: 'success',
          detail: `Verified sales, profit, credit balances, and stock movements across ${report.shops_checked} shop(s).`,
        });
      } else {
        notify(`${report.total_differences} ledger discrepancy(ies) detected`, {
          kind: 'error',
          detail: 'Inspect the reconciliation breakdown below.',
        });
      }
    } catch (error) {
      notify('Could not run ledger reconciliation', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setIsReconciling(false);
    }
  };

  const securityAlerts = useMemo(
    () =>
      platformAlerts.filter((alert) => alert.severity !== 'info' && alert.category !== 'sync_note'),
    [platformAlerts]
  );

  const lowPrioritySyncNotes = useMemo(
    () =>
      platformAlerts.filter((alert) => alert.severity === 'info' || alert.category === 'sync_note'),
    [platformAlerts]
  );

  const monitoringSummary = useMemo(() => {
    let smsCount = 0;
    let syncFailCount = 0;
    let reconcileDiffCount = 0;
    let securityAndClientCount = 0;
    for (const alert of securityAlerts) {
      if (alert.category === 'sms_cap' || alert.category === 'sms_abuse') smsCount++;
      else if (alert.category === 'sync_failure') syncFailCount++;
      else if (alert.category === 'reconcile_diff') reconcileDiffCount++;
      else securityAndClientCount++;
    }
    return { smsCount, syncFailCount, reconcileDiffCount, securityAndClientCount };
  }, [securityAlerts]);

  const handleRefreshAlerts = async () => {
    setIsRefreshingAlerts(true);
    try {
      await adminRefreshPlatformAlerts();
      notify('Monitoring alerts refreshed', { kind: 'success' });
    } catch (error) {
      notify('Could not refresh alerts', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setIsRefreshingAlerts(false);
    }
  };

  const handleResolveAlert = async (alert: PlatformAlertRow) => {
    setResolvingAlertId(alert.id);
    try {
      await adminResolvePlatformAlert(alert.id);
      notify('Alert marked resolved', {
        kind: 'success',
        detail: `${alert.title} was recorded as resolved in platform audit.`,
      });
    } catch (error) {
      notify('Could not resolve alert', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setResolvingAlertId(null);
    }
  };

  const handleRunSubscriptionReconciliation = async () => {
    setIsReconcilingSubscriptions(true);
    try {
      const report = await adminReconcileSubscriptions(null);
      setSubscriptionReconciliationReport(report);
      if (report.total_differences === 0) {
        notify('All subscriptions reconciled (0 differences)', {
          kind: 'success',
          detail: `Verified subscription expiry dates, plan prices, reference locks, and pointers across ${report.shops_checked} shop(s).`,
        });
      } else {
        notify(`${report.total_differences} subscription discrepancy(ies) detected`, {
          kind: 'error',
          detail: 'Inspect the subscription reconciliation breakdown below.',
        });
      }
    } catch (error) {
      notify('Could not run subscription reconciliation', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setIsReconcilingSubscriptions(false);
    }
  };

  const pendingPaymentCount = subscriptionPayments.filter(
    (payment) => payment.status === 'pending'
  ).length;

  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.ReactNode;
    badge: number;
    hint: string;
  }[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <Activity className="h-4 w-4 shrink-0" />,
      badge: securityAlerts.length,
      hint: 'Open alerts, offline sync notes and the platform key numbers.',
    },
    {
      id: 'reconciliation',
      label: 'Reconciliation',
      icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
      badge: reconciliationReport ? reconciliationReport.total_differences : 0,
      hint: 'Verify shop ledgers, stock movements and subscription records.',
    },
    {
      id: 'payments',
      label: 'Payments',
      icon: <CreditCard className="h-4 w-4 shrink-0" />,
      badge: pendingPaymentCount,
      hint: 'Check MTN and Airtel payment proofs before you activate a plan.',
    },
    {
      id: 'shops',
      label: 'Shops',
      icon: <Store className="h-4 w-4 shrink-0" />,
      badge: allShops.length,
      hint: 'Search accounts, extend plans, reset PINs or suspend a shop.',
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10">
      <header className="relative overflow-hidden rounded-2xl bg-[#103d32] px-5 py-5 text-white shadow-[0_12px_35px_rgba(15,61,48,0.13)] sm:px-7 sm:py-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-28 h-64 w-64 rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 -top-20 h-48 w-48 rounded-full border border-white/10"
        />
        <div className="relative flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-emerald-100 sm:flex sm:h-12 sm:w-12">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-200">
                CountUp · Administration
              </p>
              <h1 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">Admin console</h1>
              <p className="mt-1 text-xs leading-relaxed text-emerald-100/85 sm:text-sm">
                Private platform administration · server-verified MFA (aal2) access
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20 sm:px-4"
          >
            <LogOut className="h-4 w-4" /> {exitLabel}
          </button>
        </div>
      </header>

      <div className="mt-5 flex flex-col gap-5 lg:mt-6 lg:flex-row lg:items-start lg:gap-6">
        <nav
          aria-label="Admin console sections"
          className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border border-b-0 border-slate-200/80 bg-white/95 px-2 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_30px_rgba(15,23,42,0.1)] backdrop-blur-md lg:sticky lg:inset-auto lg:top-5 lg:w-60 lg:shrink-0 lg:rounded-2xl lg:border lg:bg-white lg:p-3 lg:shadow-[0_8px_30px_rgba(15,23,42,0.04)]"
        >
          <p className="hidden px-3 pb-3 pt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 lg:block">
            Workspace
          </p>
          <div className="grid grid-cols-4 gap-1 lg:flex lg:flex-col lg:gap-1.5">
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveSection(item.id)}
                  className={`relative flex min-h-[54px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1.5 text-center text-sm font-semibold transition lg:min-h-[48px] lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:py-2.5 lg:text-left ${
                    active
                      ? 'bg-emerald-900 text-white shadow-[0_5px_14px_rgba(6,78,59,0.18)]'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
                  }`}
                >
                  {item.icon}
                  <span className="max-w-full text-[10px] leading-tight sm:text-xs lg:whitespace-nowrap lg:text-sm">
                    {item.label}
                  </span>
                  <span
                    className={`absolute right-1 top-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold tabular-nums lg:static lg:ml-auto lg:px-2 lg:text-[10px] ${active ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'}`}
                  >
                    {item.badge}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 hidden rounded-xl bg-slate-50 p-3 lg:block">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Current section
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {navItems.find((item) => item.id === activeSection)?.hint}
            </p>
          </div>
        </nav>

        <div className="min-w-0 flex-1 space-y-5">
          <div hidden={activeSection !== 'overview'} className="space-y-5">
            <section
              aria-label="Platform statistics"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-7"
            >
              {[
                ['Shops', stats.total],
                ['Active', stats.active],
                ['Free trial', stats.trial],
                ['Pending payment', stats.pending],
                ['Expired', stats.expired],
                ['Suspended', stats.suspended],
                ['Approved payments', money(stats.receivedNgwee)],
              ].map(([label, value]) => (
                <div
                  key={String(label)}
                  className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-[0_4px_20px_rgba(15,23,42,0.035)] sm:p-4"
                >
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                    {label}
                  </p>
                  <p className="mt-2 break-words text-lg font-bold tracking-tight tabular-nums text-slate-950 sm:text-xl">
                    {value}
                  </p>
                </div>
              ))}
            </section>
            <section
              aria-label="Platform monitoring and alerts"
              className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_20px_rgba(15,23,42,0.035)] sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2">
                  <Activity className="mt-0.5 h-5 w-5 text-emerald-800 shrink-0" />
                  <div>
                    <h2 className="text-base font-bold tracking-tight text-slate-900">
                      Platform monitoring &amp; alerts
                    </h2>
                    <p className="text-xs text-slate-500">
                      Tracks SMS cap warnings/stops, failed sync batches, ledger/subscription
                      reconcile differences, security events, and client runtime errors.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRefreshAlerts()}
                  disabled={isRefreshingAlerts}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRefreshingAlerts ? 'animate-spin' : ''}`}
                  />
                  {isRefreshingAlerts ? 'Refreshing…' : 'Refresh alerts'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ['SMS cap & abuse', monitoringSummary.smsCount],
                  ['Failed sync batches', monitoringSummary.syncFailCount],
                  ['Reconcile differences', monitoringSummary.reconcileDiffCount],
                  ['Security & client errors', monitoringSummary.securityAndClientCount],
                ].map(([label, count]) => {
                  const numeric = Number(count);
                  return (
                    <div
                      key={String(label)}
                      className={`rounded-lg border p-2.5 ${
                        numeric > 0
                          ? 'border-amber-300 bg-amber-50/70 text-amber-950'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wide opacity-80">
                        {label}
                      </p>
                      <p className="mt-0.5 text-base font-extrabold tabular-nums">{numeric}</p>
                    </div>
                  );
                })}
              </div>

              {securityAlerts.length === 0 ? (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-900">
                  No unresolved SMS cap, sync batch, reconciliation, or security alerts.
                </p>
              ) : (
                <div aria-label="System security and SMS alerts" className="space-y-2">
                  {securityAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      role="alert"
                      className={`rounded-xl border p-3.5 text-xs ${
                        alert.severity === 'critical'
                          ? 'border-rose-300 bg-rose-50 text-rose-950'
                          : 'border-amber-300 bg-amber-50 text-amber-950'
                      }`}
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-start gap-2 min-w-0">
                          <AlertTriangle
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              alert.severity === 'critical' ? 'text-rose-700' : 'text-amber-700'
                            }`}
                          />
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-current/20">
                                {alertCategoryLabel(alert.category)}
                              </span>
                              <p className="font-extrabold">{alert.title}</p>
                            </div>
                            <p className="break-words">{alert.detail}</p>
                            {alert.created_at && (
                              <p className="text-[10px] opacity-75">
                                Recorded {new Date(alert.created_at).toLocaleString()}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={resolvingAlertId === alert.id}
                          onClick={() => void handleResolveAlert(alert)}
                          className="min-h-[36px] shrink-0 self-start rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {resolvingAlertId === alert.id ? 'Resolving…' : 'Mark resolved'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {lowPrioritySyncNotes.length > 0 && (
              <section
                aria-label="Low-priority offline sync notes"
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1.5"
              >
                <p className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Clock3 className="h-3.5 w-3.5 text-slate-500" />
                  Offline sync notes ({lowPrioritySyncNotes.length})
                </p>
                <div className="space-y-1">
                  {lowPrioritySyncNotes.map((note) => (
                    <p key={note.id} className="text-[11px] text-slate-600">
                      <span className="font-semibold text-slate-800">{note.title}:</span>{' '}
                      {note.detail}
                    </p>
                  ))}
                </div>
              </section>
            )}
          </div>

          <div hidden={activeSection !== 'reconciliation'}>
            <section
              aria-label="Ledger and stock reconciliation"
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_20px_rgba(15,23,42,0.035)] sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Ledger & stock reconciliation
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verifies sale totals = lines, profit = revenue − cost, customer balances, and
                    stock = initial + movements across every shop.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleRunReconciliation}
                    disabled={isReconciling}
                    className="min-h-[38px] rounded-lg bg-emerald-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
                  >
                    {isReconciling ? 'Checking ledgers…' : 'Verify all ledgers'}
                  </button>
                  <button
                    type="button"
                    onClick={handleRunSubscriptionReconciliation}
                    disabled={isReconcilingSubscriptions}
                    className="min-h-[38px] rounded-lg border border-emerald-800 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
                  >
                    {isReconcilingSubscriptions
                      ? 'Checking subscriptions…'
                      : 'Verify subscriptions'}
                  </button>
                </div>
              </div>
              {reconciliationReport && (
                <div
                  className={`mt-3 rounded-lg border p-3 text-xs ${
                    reconciliationReport.total_differences === 0
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                      : 'border-rose-300 bg-rose-50 text-rose-950'
                  }`}
                >
                  <p className="font-bold">
                    {reconciliationReport.total_differences === 0
                      ? `0 differences across ${reconciliationReport.shops_checked} shop(s)`
                      : `${reconciliationReport.total_differences} difference(s) across ${reconciliationReport.shops_checked} shop(s)`}
                  </p>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    Sale lines: {reconciliationReport.sale_line_mismatch_count} · Profit:{' '}
                    {reconciliationReport.sale_profit_mismatch_count} · Credit balances:{' '}
                    {reconciliationReport.customer_balance_mismatch_count} · Stock movements:{' '}
                    {reconciliationReport.stock_movement_mismatch_count}
                  </p>
                </div>
              )}
              {subscriptionReconciliationReport && (
                <div
                  className={`mt-3 rounded-lg border p-3 text-xs ${
                    subscriptionReconciliationReport.total_differences === 0
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                      : 'border-rose-300 bg-rose-50 text-rose-950'
                  }`}
                >
                  <p className="font-bold">
                    {subscriptionReconciliationReport.total_differences === 0
                      ? `0 subscription differences across ${subscriptionReconciliationReport.shops_checked} shop(s)`
                      : `${subscriptionReconciliationReport.total_differences} subscription difference(s) across ${subscriptionReconciliationReport.shops_checked} shop(s)`}
                  </p>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    Expiry windows: {subscriptionReconciliationReport.expiry_mismatch_count} · Plan
                    prices: {subscriptionReconciliationReport.payment_amount_mismatch_count} ·
                    Reference locks:{' '}
                    {subscriptionReconciliationReport.reference_lock_mismatch_count} · Shop
                    pointers: {subscriptionReconciliationReport.shop_pointer_mismatch_count}
                  </p>
                </div>
              )}
            </section>
          </div>

          <div hidden={activeSection !== 'payments'}>
            <section className="space-y-3" aria-labelledby="payments-title">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-emerald-800" />
                <div>
                  <h2
                    id="payments-title"
                    className="text-lg font-bold tracking-tight text-slate-900"
                  >
                    Manual payment review
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verify the MTN/Airtel transaction independently before approving. A submitted
                    reference is not proof of payment.
                  </p>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                <label className="relative block">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    value={paymentSearch}
                    onChange={(event) => setPaymentSearch(event.target.value)}
                    placeholder="Search shop, owner ID, phone or reference"
                    aria-label="Search payment submissions"
                    className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm shadow-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
                <div className="flex gap-1 overflow-x-auto" aria-label="Payment status filter">
                  {(['pending', 'approved', 'rejected', 'all'] as const).map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      aria-pressed={paymentFilter === filter}
                      onClick={() => setPaymentFilter(filter)}
                      className={`min-h-[44px] rounded-lg px-3 text-xs font-bold capitalize ${paymentFilter === filter ? 'bg-emerald-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>

              {visiblePayments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                  {paymentFilter === 'pending'
                    ? 'No payments are awaiting review.'
                    : 'No matching payment history.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {visiblePayments.map((payment) => {
                    const pending = payment.status === 'pending';
                    const deciding = isUpdating === payment.id;
                    const customerShop = allShops.find((entry) => entry.id === payment.shopId);
                    return (
                      <article
                        key={payment.id}
                        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_20px_rgba(15,23,42,0.035)] sm:p-5"
                      >
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0 space-y-1 text-sm">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-bold text-slate-950">
                                {payment.shopNameSnapshot || 'Shop'}
                              </h3>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${pending ? 'bg-amber-100 text-amber-900' : payment.status === 'approved' ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'}`}
                              >
                                {payment.status}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600">
                              Shop {payment.shopId} · owner {payment.ownerUid}
                            </p>
                            {(() => {
                              const expectedPlan = SUBSCRIPTION_PLAN_TERMS[payment.planId];
                              const expectedNgwee = expectedPlan?.priceNgwee ?? payment.amountNgwee;
                              const priceMatches = payment.amountNgwee === expectedNgwee;
                              return (
                                <div
                                  aria-label="Payment verification details"
                                  className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-xs sm:grid-cols-3 lg:grid-cols-6"
                                >
                                  <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-500">
                                      Shop
                                    </p>
                                    <p className="font-semibold text-slate-900 break-words">
                                      {payment.shopNameSnapshot ||
                                        allShops.find((s) => s.id === payment.shopId)?.name ||
                                        payment.shopId}
                                    </p>
                                    <p className="font-mono text-[10px] text-slate-500 truncate">
                                      {payment.shopId}
                                    </p>
                                    {customerShop?.ownerPhone && (
                                      <p className="font-mono text-[10px] text-slate-500">
                                        Owner {customerShop.ownerPhone}
                                      </p>
                                    )}
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-500">
                                      Plan
                                    </p>
                                    <p className="font-semibold text-slate-900">
                                      {expectedPlan?.name ?? payment.planId}
                                    </p>
                                    <p className="text-[10px] text-slate-500">
                                      Expected {money(expectedNgwee)}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-500">
                                      Amount
                                    </p>
                                    <p
                                      className={`font-bold ${priceMatches ? 'text-emerald-900' : 'text-rose-800'}`}
                                    >
                                      {money(payment.amountNgwee)}
                                    </p>
                                    <p className="text-[10px] text-slate-500">
                                      {priceMatches ? 'Matches plan' : 'Plan mismatch'}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-500">
                                      Payer phone
                                    </p>
                                    <p className="font-mono font-semibold text-slate-900">
                                      {payment.payerPhone}
                                    </p>
                                    <p className="text-[10px] text-slate-500">
                                      {networkName(payment.network)}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-500">
                                      Reference
                                    </p>
                                    <p className="break-all font-mono font-bold text-slate-900">
                                      {payment.transactionReference}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-500">
                                      Payment date
                                    </p>
                                    <p className="font-semibold text-slate-900">
                                      {payment.paymentDate}
                                    </p>
                                  </div>
                                </div>
                              );
                            })()}
                            {payment.paymentScreenshotData && (
                              <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                                <p className="text-[10px] font-bold uppercase text-slate-500">
                                  Payment screenshot
                                </p>
                                <a
                                  href={payment.paymentScreenshotData}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1 block"
                                >
                                  <img
                                    src={payment.paymentScreenshotData}
                                    alt="Payment screenshot submitted by customer"
                                    className="max-h-56 w-auto max-w-full rounded-lg border border-slate-200"
                                  />
                                </a>
                              </div>
                            )}
                            <p className="text-xs text-slate-500">
                              Submitted {dateTime(payment.submittedAtMs)}
                            </p>
                            {payment.reviewedAtMs && (
                              <p className="text-xs text-slate-500">
                                Reviewed {dateTime(payment.reviewedAtMs)} · reviewer{' '}
                                {payment.reviewedByUid || '—'}
                              </p>
                            )}
                            {payment.subscriptionStartAt && (
                              <p className="text-xs font-semibold text-emerald-900">
                                Subscription: {dateTime(payment.subscriptionStartAtMs)} to{' '}
                                {payment.subscriptionExpiryAt
                                  ? new Date(payment.subscriptionExpiryAt).toLocaleDateString()
                                  : '—'}
                              </p>
                            )}
                            {payment.rejectionReason && (
                              <p className="text-xs text-rose-800">
                                Reason: {payment.rejectionReason}
                              </p>
                            )}
                          </div>
                          {pending && (
                            <div className="flex shrink-0 flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={deciding}
                                onClick={() => void handleReview(payment, 'approve')}
                                className="flex min-h-[42px] items-center gap-1.5 rounded-lg bg-emerald-800 px-3 text-xs font-bold text-white disabled:opacity-50"
                              >
                                <CheckCircle className="h-4 w-4" /> Approve &amp; activate
                              </button>
                              <button
                                type="button"
                                disabled={deciding}
                                onClick={() => {
                                  setRejectingId(rejectingId === payment.id ? null : payment.id);
                                  setRejectionReason('');
                                }}
                                className="flex min-h-[42px] items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 text-xs font-bold text-rose-800 disabled:opacity-50"
                              >
                                <Ban className="h-4 w-4" /> Reject
                              </button>
                            </div>
                          )}
                        </div>
                        {pending && rejectingId === payment.id && (
                          <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row">
                            <label className="flex-1 text-xs font-semibold text-slate-700">
                              Rejection reason (required)
                              <input
                                required
                                aria-required="true"
                                value={rejectionReason}
                                onChange={(event) => setRejectionReason(event.target.value)}
                                maxLength={500}
                                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                                placeholder="Required (min 3 characters), e.g., reference not found in operator statement"
                              />
                            </label>
                            <button
                              type="button"
                              disabled={deciding || rejectionReason.trim().length < 3}
                              onClick={() => void handleReview(payment, 'reject')}
                              className="mt-4 min-h-[42px] rounded-lg bg-rose-800 px-4 text-xs font-bold text-white disabled:opacity-50 sm:self-end"
                            >
                              {deciding ? 'Saving…' : 'Confirm rejection'}
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <div hidden={activeSection !== 'shops'}>
            <section className="space-y-3" aria-labelledby="shops-title">
              <div className="flex items-center gap-2">
                <Search className="h-5 w-5 text-emerald-800" />
                <div>
                  <h2 id="shops-title" className="text-lg font-bold tracking-tight text-slate-900">
                    Shops and accounts
                  </h2>
                  <p className="text-xs text-slate-500">
                    Search, inspect status, extend a plan, or suspend an account.
                  </p>
                </div>
              </div>
              <label className="relative block">
                <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search by shop name, owner phone or shop ID"
                  aria-label="Search shops and accounts"
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm shadow-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              <div
                className="flex gap-1 overflow-x-auto"
                aria-label="Shop subscription status filter"
              >
                {(
                  [
                    'all',
                    'active',
                    'trial',
                    'trial_expired',
                    'pending_payment',
                    'expired',
                    'rejected',
                    'suspended',
                  ] as const
                ).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    aria-pressed={shopFilter === filter}
                    onClick={() => setShopFilter(filter)}
                    className={`min-h-[40px] shrink-0 rounded-lg px-3 text-xs font-bold capitalize ${shopFilter === filter ? 'bg-emerald-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
                  >
                    {filter.replace('_', ' ')}
                  </button>
                ))}
              </div>
              {shopList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                  No shops found.
                </div>
              ) : (
                <div className="space-y-2">
                  {shopList.map((entry) => {
                    const info = getSubscriptionInfo(
                      entry.createdAt,
                      entry.planExpiryDate,
                      entry.planStatus,
                      entry.isDeactivated,
                      entry.salesAccessUntilMs,
                      undefined,
                      entry.planExpiryAtMs
                    );
                    return (
                      <article
                        key={entry.id}
                        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_20px_rgba(15,23,42,0.035)] sm:p-5"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate font-bold text-slate-950">{entry.name}</h3>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                                {info.status.replace('_', ' ')}
                              </span>
                            </div>
                            <p className="mt-1 break-all text-xs text-slate-600">
                              Contact number:{' '}
                              {entry.contactPhone || entry.ownerPhone || 'Not provided'} · Shop ID:{' '}
                              {entry.id}
                            </p>
                            <p className="text-xs text-slate-600">
                              Plan: {entry.planType || 'trial'} · expires{' '}
                              {info.effectiveExpiry.toLocaleDateString()} · access{' '}
                              {info.canRecordSales ? 'allowed' : 'locked'}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isUpdating === entry.id}
                              onClick={() => {
                                if (
                                  resettingLockoutShopId === entry.id &&
                                  securityActionMode === 'lockout'
                                ) {
                                  setResettingLockoutShopId(null);
                                } else {
                                  setResettingLockoutShopId(entry.id);
                                  setSecurityActionMode('lockout');
                                }
                                setIdentityCheckNote('');
                              }}
                              className="flex min-h-[40px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                            >
                              <KeyRound className="h-4 w-4" /> Reset PIN lockout
                            </button>
                            <button
                              type="button"
                              disabled={isUpdating === entry.id}
                              onClick={() => {
                                if (
                                  resettingLockoutShopId === entry.id &&
                                  securityActionMode === 'pin_reset_72h'
                                ) {
                                  setResettingLockoutShopId(null);
                                } else {
                                  setResettingLockoutShopId(entry.id);
                                  setSecurityActionMode('pin_reset_72h');
                                }
                                setIdentityCheckNote('');
                              }}
                              className="flex min-h-[40px] items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-bold text-rose-950 hover:bg-rose-100 disabled:opacity-50"
                            >
                              <Clock3 className="h-4 w-4" /> Approve 72h PIN reset
                            </button>
                            <button
                              type="button"
                              disabled={isUpdating === entry.id}
                              onClick={() => void handleExtend(entry)}
                              className="flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-800 disabled:opacity-50"
                            >
                              <CalendarPlus className="h-4 w-4" /> Extend
                            </button>
                            <button
                              type="button"
                              disabled={isUpdating === entry.id}
                              onClick={() => void handleSuspend(entry)}
                              className={`flex min-h-[40px] items-center gap-1 rounded-lg px-3 text-xs font-bold text-white disabled:opacity-50 ${entry.isDeactivated ? 'bg-emerald-800' : 'bg-rose-800'}`}
                            >
                              {entry.isDeactivated ? (
                                <CheckCircle className="h-4 w-4" />
                              ) : (
                                <Ban className="h-4 w-4" />
                              )}
                              {entry.isDeactivated ? 'Reactivate' : 'Suspend'}
                            </button>
                            <button
                              type="button"
                              disabled={isUpdating !== null || shop?.id === entry.id}
                              onClick={() => {
                                setDeletingShopId(entry.id);
                                setDeleteConfirmation('');
                                setDeleteReason('');
                              }}
                              className="flex min-h-[40px] items-center gap-1 rounded-lg border border-red-700 px-3 text-xs font-bold text-red-800 disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" /> Delete user / shop
                            </button>
                          </div>
                        </div>
                        {deletingShopId === entry.id && (
                          <div
                            role="group"
                            aria-label={`Delete ${entry.name}`}
                            className="mt-3 space-y-3 rounded-lg border border-red-300 bg-red-50 p-3"
                          >
                            <p className="text-sm font-bold text-red-900">
                              Permanently delete {entry.name}?
                            </p>
                            <p className="text-sm text-red-900">
                              This permanently deletes the shop and its business records. It cannot
                              be undone. The owner's sign-in account is not deleted. Audit and trial
                              history are retained.
                            </p>
                            <label className="block text-sm font-semibold text-red-900">
                              Type the exact shop name to confirm
                              <input
                                value={deleteConfirmation}
                                onChange={(event) => setDeleteConfirmation(event.target.value)}
                                className="mt-1 min-h-[42px] w-full rounded-lg border border-red-300 bg-white px-3 font-normal"
                              />
                            </label>
                            <label className="block text-sm font-semibold text-red-900">
                              Reason (optional)
                              <input
                                value={deleteReason}
                                onChange={(event) => setDeleteReason(event.target.value)}
                                maxLength={500}
                                className="mt-1 min-h-[42px] w-full rounded-lg border border-red-300 bg-white px-3 font-normal"
                              />
                            </label>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={
                                  isUpdating !== null ||
                                  normalizeShopNameConfirm(deleteConfirmation) !==
                                    normalizeShopNameConfirm(entry.name)
                                }
                                onClick={() => void handleDeleteShop(entry)}
                                className="min-h-[40px] rounded-lg bg-red-800 px-3 text-sm font-bold text-white disabled:opacity-50"
                              >
                                Delete forever
                              </button>
                              <button
                                type="button"
                                disabled={isUpdating !== null}
                                onClick={() => setDeletingShopId(null)}
                                className="min-h-[40px] rounded-lg border border-slate-300 px-3 text-sm font-bold"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                        {resettingLockoutShopId === entry.id && (
                          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                            <label className="block text-xs font-semibold text-slate-700">
                              Identity check note (required, 10–500 characters)
                              <input
                                value={identityCheckNote}
                                onChange={(event) => setIdentityCheckNote(event.target.value)}
                                maxLength={500}
                                className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                                placeholder="e.g., Called owner on verified phone and confirmed shop name & recent stock items"
                              />
                            </label>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[11px] text-slate-500">
                                {securityActionMode === 'pin_reset_72h'
                                  ? 'Starts a 72-hour waiting period, sends an SMS warning to the owner, and posts an urgent alert on the existing shop phone.'
                                  : 'Saved to platform audit and notifies the shop’s existing device on next sync.'}
                              </p>
                              {securityActionMode === 'pin_reset_72h' ? (
                                <button
                                  type="button"
                                  disabled={
                                    isUpdating === entry.id || identityCheckNote.trim().length < 10
                                  }
                                  onClick={() => void handleInitiatePinReset72h(entry)}
                                  className="min-h-[40px] rounded-lg bg-rose-900 px-4 text-xs font-bold text-white hover:bg-rose-950 disabled:opacity-50"
                                >
                                  {isUpdating === entry.id
                                    ? 'Initiating 72h reset…'
                                    : 'Confirm 72-hour PIN reset'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={
                                    isUpdating === entry.id || identityCheckNote.trim().length < 10
                                  }
                                  onClick={() => void handleResetPinLockout(entry)}
                                  className="min-h-[40px] rounded-lg bg-amber-900 px-4 text-xs font-bold text-white hover:bg-amber-950 disabled:opacity-50"
                                >
                                  {isUpdating === entry.id ? 'Resetting…' : 'Confirm lockout reset'}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
            <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            Payment references are unique per operator and permanently retained in the review
            history. Check the operator’s transaction record before activating a subscription.
          </p>
        </div>
      </div>
    </div>
  );
};
