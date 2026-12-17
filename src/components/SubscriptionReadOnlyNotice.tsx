import React from 'react';
import { Download, Lock } from 'lucide-react';
import { useShop } from '../context/ShopContext';

/**
 * Shown above the shop screens when the trial or paid plan has ended.
 * Records stay visible and exportable. All add, edit and delete actions
 * are locked until the subscription is renewed.
 */
export const SubscriptionReadOnlyNotice: React.FC<{ onOpenPlan: () => void }> = ({
  onOpenPlan,
}) => {
  const { subscription, isAdmin, t } = useShop();
  const needsNotice =
    !isAdmin &&
    (subscription.status === 'trial_expired' ||
      subscription.status === 'expired' ||
      subscription.status === 'pending_payment' ||
      subscription.status === 'rejected');

  if (!needsNotice) return null;

  const detail =
    subscription.status === 'pending_payment'
      ? 'Your payment is waiting for verification. Your records are safe and open in read-only mode.'
      : subscription.status === 'rejected'
        ? 'Your last payment was not approved. Your records are safe and open in read-only mode.'
        : 'Your subscription has expired. Your records are safe and open in read-only mode. Renew to add or change records.';

  return (
    <section
      role="status"
      aria-label="Read-only mode"
      className="mx-auto w-full max-w-7xl px-3 pt-3 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-amber-950 shadow-xs">
        <div className="flex min-w-0 items-start gap-2.5">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div className="min-w-0 text-xs">
            <p className="font-bold">Read-only mode · {t.planExpired}</p>
            <p className="mt-0.5 text-amber-800">{detail}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('export-data'))}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 text-xs font-bold text-amber-950 hover:bg-amber-100"
          >
            <Download className="h-3.5 w-3.5" />
            Export my data
          </button>
          <button
            type="button"
            onClick={onOpenPlan}
            className="min-h-[40px] rounded-xl bg-emerald-900 px-3.5 text-xs font-bold text-white hover:bg-emerald-950"
          >
            {t.payNow}
          </button>
        </div>
      </div>
    </section>
  );
};
