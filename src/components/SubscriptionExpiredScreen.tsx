import React from 'react';
import { CreditCard, Download, LogOut, ShieldCheck } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  OFFICIAL_AIRTEL_PAYMENT_NAME,
  OFFICIAL_AIRTEL_PAYMENT_NUMBER,
  OFFICIAL_MTN_PAYMENT_NAME,
  OFFICIAL_MTN_PAYMENT_NUMBER,
} from '../../shared/subscriptionPlans';

interface SubscriptionExpiredScreenProps {
  onOpenPlan: () => void;
}

const statusCopy = (status: string): { label: string; title: string; detail: string } => {
  switch (status) {
    case 'trial_expired':
      return {
        label: 'Trial Expired',
        title: 'Your 14-day free trial has ended.',
        detail: 'Subscribe to CountUp Pro for K99.99 per month to keep recording sales.',
      };
    case 'pending_payment':
      return {
        label: 'Pending Verification',
        title: 'Your payment is waiting for verification.',
        detail:
          'CountUp Pro will activate only after an administrator confirms your payment. You can check the status or submit payment details now.',
      };
    case 'rejected':
      return {
        label: 'Payment Rejected',
        title: 'Your last payment was not approved.',
        detail:
          'Open your subscription page to read the reason and submit a new payment. Your records are safe.',
      };
    default:
      return {
        label: 'Expired Subscription',
        title: 'Your CountUp Pro subscription has ended.',
        detail: 'Subscribe again for K99.99 per month. Your existing records are kept safe.',
      };
  }
};

export const SubscriptionExpiredScreen: React.FC<SubscriptionExpiredScreenProps> = ({
  onOpenPlan,
}) => {
  const { subscription, shop, logout, isAdmin } = useShop();
  const copy = statusCopy(subscription.status);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8 text-slate-900">
      <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-900">
            {copy.label}
          </span>
          <img
            src="/brand/icon.png"
            alt="CountUp"
            className="h-10 w-10 rounded-xl object-contain"
          />
        </div>

        <div>
          <h1 className="text-xl font-black text-slate-950">{copy.title}</h1>
          <p className="mt-2 text-sm text-slate-600">{copy.detail}</p>
        </div>

        <section className="rounded-2xl border border-emerald-800 bg-emerald-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
            CountUp Pro
          </p>
          <p className="mt-1 text-3xl font-black tabular-nums text-emerald-950">K99.99</p>
          <p className="text-sm font-semibold text-emerald-900">per month · 30 days access</p>
          <p className="mt-2 text-xs text-emerald-950">
            Manual Mobile Money. No automatic renewal. No automatic deductions.
          </p>
          <div className="mt-3 grid gap-2 text-sm font-semibold text-emerald-950">
            <div>
              <p>MTN: {shop?.momoMtnNumber || OFFICIAL_MTN_PAYMENT_NUMBER}</p>
              <p className="text-xs font-medium text-emerald-900">
                Name: {OFFICIAL_MTN_PAYMENT_NAME}
              </p>
            </div>
            <div>
              <p>Airtel: {shop?.momoAirtelNumber || OFFICIAL_AIRTEL_PAYMENT_NUMBER}</p>
              <p className="text-xs font-medium text-emerald-900">
                Name: {OFFICIAL_AIRTEL_PAYMENT_NAME}
              </p>
            </div>
          </div>
        </section>

        <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
          Your sales, stock, customers, credit records and reports are not deleted. Sign in is
          allowed, and you can export your business data at any time.
        </p>

        <div className="grid gap-2">
          <button
            type="button"
            onClick={onOpenPlan}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 text-sm font-bold text-white"
          >
            <CreditCard className="h-4 w-4" />
            Subscribe Now
          </button>
          {subscription.status === 'pending_payment' && (
            <button
              type="button"
              onClick={onOpenPlan}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800"
            >
              View Pending Verification status
            </button>
          )}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('export-data'))}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800"
          >
            <Download className="h-4 w-4" />
            Export my business data
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-admin'))}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800"
            >
              Open admin console
            </button>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-sm font-bold text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
};
