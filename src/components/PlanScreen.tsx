import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  CreditCard,
  ImagePlus,
  Info,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SUBSCRIPTION_PLANS } from '../config/plans';
import { useShop } from '../context/ShopContext';
import { ManualPaymentNetwork, PlanBillingCycle, SubscriptionPayment } from '../types';
import {
  getManualPaymentInstructions,
  ManualPaymentInstructions,
} from '../services/subscriptionPayments';
import {
  OFFICIAL_AIRTEL_PAYMENT_NAME,
  OFFICIAL_AIRTEL_PAYMENT_NUMBER,
  OFFICIAL_MTN_PAYMENT_NAME,
  OFFICIAL_MTN_PAYMENT_NUMBER,
  TRIAL_DURATION_DAYS,
} from '../../shared/subscriptionPlans';
import { useToast } from './Toast';

interface PlanScreenProps {
  onClose: () => void;
}

const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const statusLabel: Record<string, string> = {
  trial: 'Trial Active',
  trial_expired: 'Trial Expired',
  pending_payment: 'Pending Verification',
  active: 'Active Subscription',
  expired: 'Expired Subscription',
  rejected: 'Payment Rejected',
  suspended: 'Suspended',
};

const paymentStatusLabel: Record<string, string> = {
  pending: 'Pending Verification',
  approved: 'Approved',
  rejected: 'Payment Rejected',
};

const FALLBACK_INSTRUCTIONS: ManualPaymentInstructions = {
  mtn: OFFICIAL_MTN_PAYMENT_NUMBER,
  airtel: OFFICIAL_AIRTEL_PAYMENT_NUMBER,
  mtnName: OFFICIAL_MTN_PAYMENT_NAME,
  airtelName: OFFICIAL_AIRTEL_PAYMENT_NAME,
  verification: 'manual',
};

const MAX_SCREENSHOT_DATA_LENGTH = 360_000;
const MAX_SCREENSHOT_FILE_BYTES = 6 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.readAsDataURL(file);
  });
}

async function compressScreenshot(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a PNG, JPEG or WebP image.');
  }
  if (file.size > MAX_SCREENSHOT_FILE_BYTES) {
    throw new Error('Choose an image smaller than 6 MB.');
  }
  const original = await readFileAsDataUrl(file);
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    if (original.length > MAX_SCREENSHOT_DATA_LENGTH) {
      throw new Error('Screenshot is too large. Choose a smaller image.');
    }
    return original;
  }
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not open the image.'));
    img.src = original;
  });
  const maxSide = 1200;
  const scale = Math.min(1, maxSide / Math.max(image.width || 1, image.height || 1));
  const width = Math.max(1, Math.round((image.width || 1) * scale));
  const height = Math.max(1, Math.round((image.height || 1) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    if (original.length > MAX_SCREENSHOT_DATA_LENGTH) {
      throw new Error('Screenshot is too large. Choose a smaller image.');
    }
    return original;
  }
  context.drawImage(image, 0, 0, width, height);
  let quality = 0.78;
  let compressed = canvas.toDataURL('image/jpeg', quality);
  while (compressed.length > MAX_SCREENSHOT_DATA_LENGTH && quality > 0.35) {
    quality -= 0.1;
    compressed = canvas.toDataURL('image/jpeg', quality);
  }
  if (compressed.length > MAX_SCREENSHOT_DATA_LENGTH) {
    throw new Error('Screenshot is too large. Choose a smaller image.');
  }
  return compressed;
}

export const PlanScreen: React.FC<PlanScreenProps> = ({ onClose }) => {
  const { shop, subscription, t, submitSubscriptionPayment, subscriptionPayments } = useShop();
  const { notify } = useToast();
  const selectedPlanId: PlanBillingCycle = 'monthly';
  const selectedPlan = SUBSCRIPTION_PLANS.monthly;
  const [network, setNetwork] = useState<ManualPaymentNetwork>('mtn');
  const [amountPaid, setAmountPaid] = useState(selectedPlan.priceKwacha.toFixed(2));
  const [transactionReference, setTransactionReference] = useState('');
  const [payerPhone, setPayerPhone] = useState(shop?.ownerPhone ?? '');
  const [paymentDate, setPaymentDate] = useState(localToday);
  const [instructions, setInstructions] = useState<ManualPaymentInstructions | null>(null);
  const [configError, setConfigError] = useState('');
  const [isLoadingInstructions, setIsLoadingInstructions] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedNetwork, setCopiedNetwork] = useState<ManualPaymentNetwork | null>(null);
  const [screenshotData, setScreenshotData] = useState<string | null>(null);
  const [screenshotName, setScreenshotName] = useState('');
  const [screenshotError, setScreenshotError] = useState('');
  const [isReadingScreenshot, setIsReadingScreenshot] = useState(false);
  const [success, setSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasPendingPayment = Boolean(
    shop?.pendingPaymentId ||
    subscriptionPayments.some((p) => p.shopId === shop?.id && p.status === 'pending')
  );
  const ownHistory = subscriptionPayments
    .filter((payment) => payment.shopId === shop?.id)
    .slice(0, 8);
  const numbers = instructions ?? FALLBACK_INSTRUCTIONS;

  useEffect(() => {
    let mounted = true;
    setIsLoadingInstructions(true);
    if (!shop?.id) {
      setConfigError('Sign in to your shop to view payment instructions.');
      setIsLoadingInstructions(false);
      return () => {
        mounted = false;
      };
    }
    getManualPaymentInstructions(shop.id)
      .then((result) => {
        if (mounted) {
          setInstructions(result);
          setConfigError('');
        }
      })
      .catch(() => {
        if (mounted) {
          setInstructions(FALLBACK_INSTRUCTIONS);
          setConfigError('');
        }
      })
      .finally(() => {
        if (mounted) setIsLoadingInstructions(false);
      });
    return () => {
      mounted = false;
    };
  }, [shop?.id]);

  const copyNumber = async (selectedNetwork: ManualPaymentNetwork) => {
    const value = selectedNetwork === 'mtn' ? numbers.mtn : numbers.airtel;
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedNetwork(selectedNetwork);
      window.setTimeout(() => setCopiedNetwork(null), 1800);
      notify('Payment number copied', { kind: 'success' });
    } catch {
      notify('Could not copy automatically', {
        kind: 'error',
        detail: 'Select and copy the number manually.',
      });
    }
  };

  const handleScreenshotSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setScreenshotError('');
    setIsReadingScreenshot(true);
    try {
      const data = await compressScreenshot(file);
      setScreenshotData(data);
      setScreenshotName(file.name);
    } catch (error) {
      setScreenshotData(null);
      setScreenshotName('');
      setScreenshotError(error instanceof Error ? error.message : 'Could not read that image.');
    } finally {
      setIsReadingScreenshot(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeScreenshot = () => {
    setScreenshotData(null);
    setScreenshotName('');
    setScreenshotError('');
  };

  const submitPayment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (hasPendingPayment) {
      notify('A payment is already awaiting verification', { kind: 'info' });
      return;
    }
    const amountNumber = Number(amountPaid.replace(/,/g, '').trim());
    const amountNgwee = Math.round(amountNumber * 100);
    if (
      !Number.isFinite(amountNumber) ||
      amountNgwee !== Math.round(selectedPlan.priceKwacha * 100)
    ) {
      notify('Amount paid must be K99.99', {
        kind: 'error',
        detail: 'CountUp Pro costs K99.99 for 30 days.',
      });
      return;
    }
    setIsSubmitting(true);
    setSuccess(false);
    try {
      await submitSubscriptionPayment({
        planId: selectedPlanId,
        network,
        transactionReference,
        payerPhone,
        paymentDate,
        amountPaidNgwee: amountNgwee,
        ...(screenshotData ? { paymentScreenshotData: screenshotData } : {}),
      });
      setSuccess(true);
      setTransactionReference('');
      setAmountPaid(selectedPlan.priceKwacha.toFixed(2));
      removeScreenshot();
      notify('Payment submitted for verification', {
        kind: 'success',
        detail: 'Your status is Pending Verification until an administrator approves the payment.',
      });
    } catch (error) {
      notify('Payment submission failed', {
        kind: 'error',
        detail: error instanceof Error ? error.message : 'Check your connection and try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const badgeClass =
    subscription.status === 'active' || subscription.status === 'trial'
      ? 'bg-emerald-100 text-emerald-900'
      : subscription.status === 'pending_payment'
        ? 'bg-amber-100 text-amber-950'
        : 'bg-rose-100 text-rose-900';

  const statusHeading =
    subscription.status === 'pending_payment'
      ? 'Pending Verification — your payment is waiting for administrator review.'
      : subscription.status === 'trial_expired'
        ? 'Your 14-day free trial has ended.'
        : subscription.status === 'rejected'
          ? 'Your last payment was rejected. Check the reason below or submit a new payment.'
          : subscription.status === 'suspended'
            ? 'This subscription is suspended. Contact platform support.'
            : subscription.status === 'expired'
              ? `${t.planExpiredNotice} Subscribe to CountUp Pro for K99.99 per month.`
              : subscription.status === 'active'
                ? `Active Subscription · ${Math.max(0, subscription.daysRemaining)} days remaining`
                : `Trial Active · ${Math.max(0, subscription.daysRemaining)} days remaining`;

  const statusDetail =
    subscription.status === 'trial' || subscription.status === 'trial_expired'
      ? `Every new shop gets a ${TRIAL_DURATION_DAYS}-day free trial. CountUp Pro costs K99.99 for 30 days. No automatic renewal.`
      : subscription.status === 'pending_payment'
        ? 'Submitting a payment does not activate CountUp Pro. Activation happens only after an administrator verifies the payment.'
        : subscription.status === 'active'
          ? 'Your sales, stock, credit and reports stay available. You can renew manually any time.'
          : 'Your records are kept safe. You can still view them, export them, and subscribe again.';

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-3 py-4 pb-24 sm:px-6">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="flex items-center gap-2 text-lg font-black text-slate-900">
              <CreditCard className="h-5 w-5 text-emerald-800" />
              {t.planTitle}
            </h1>
            <p className="text-xs text-slate-500">
              CountUp Pro · K99.99 per month · manual Mobile Money
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] rounded-lg bg-slate-100 px-3 text-xs font-bold text-slate-700"
        >
          {t.close}
        </button>
      </header>

      <section
        className="rounded-xl border border-slate-200 bg-white p-4"
        aria-label="Current subscription status"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${badgeClass}`}
            >
              {statusLabel[subscription.status] || subscription.status}
            </span>
            <h2 className="mt-2 text-base font-bold text-slate-950">{statusHeading}</h2>
            <p className="mt-1 text-xs text-slate-600">{statusDetail}</p>
            {subscription.effectiveExpiry && (
              <p className="mt-1 text-xs text-slate-500">
                Current access ends {subscription.effectiveExpiry.toLocaleDateString()}.
              </p>
            )}
          </div>
          {subscription.canRecordSales ? (
            <ShieldCheck className="h-8 w-8 text-emerald-800" />
          ) : (
            <Lock className="h-8 w-8 text-rose-700" />
          )}
        </div>
        <div className="mt-3 flex items-start gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
          <span>{t.existingDataSafe}</span>
        </div>
      </section>

      <section className="rounded-xl border border-emerald-800 bg-emerald-50 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">CountUp Pro</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-3xl font-black tabular-nums text-emerald-950">K99.99</p>
            <p className="text-sm font-semibold text-emerald-900">per month · 30 days access</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-emerald-900">
            <Check className="h-4 w-4" />
            One plan
          </div>
        </div>
        <p className="mt-2 text-xs text-emerald-950">
          Pay manually. No automatic renewal. No automatic deductions. No stored payment card
          details.
        </p>
      </section>

      <section
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
        aria-labelledby="manual-payment-title"
      >
        <div>
          <h2 id="manual-payment-title" className="font-bold text-slate-950">
            Subscribe Now — payment instructions
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Send K99.99 by Mobile Money to the number for your network. Then submit the payment
            details below.
          </p>
        </div>

        {configError && (
          <p
            role="alert"
            className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
          >
            {configError}
          </p>
        )}

        <fieldset className="space-y-2">
          <legend className="text-xs font-bold uppercase tracking-wide text-slate-600">
            Choose payment method
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(['mtn', 'airtel'] as const).map((operator) => {
              const value = operator === 'mtn' ? numbers.mtn : numbers.airtel;
              const label = operator === 'mtn' ? 'MTN Mobile Money' : 'Airtel Money';
              const selected = network === operator;
              return (
                <div
                  key={operator}
                  className={`rounded-lg border p-3 ${
                    selected
                      ? 'border-emerald-800 bg-emerald-50 ring-1 ring-emerald-800'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setNetwork(operator)}
                    className="flex w-full items-center justify-between gap-2 text-left"
                  >
                    <span className="text-xs font-bold text-slate-900">{label}</span>
                    {selected && <Check className="h-4 w-4 shrink-0 text-emerald-800" />}
                  </button>
                  <p className="mt-2 break-all font-mono text-sm font-bold text-slate-950">
                    {isLoadingInstructions ? 'Loading payment number…' : value || 'Not available'}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Name:{' '}
                    {operator === 'mtn'
                      ? numbers.mtnName || OFFICIAL_MTN_PAYMENT_NAME
                      : numbers.airtelName || OFFICIAL_AIRTEL_PAYMENT_NAME}
                  </p>
                  <button
                    type="button"
                    disabled={!value || isLoadingInstructions}
                    onClick={() => void copyNumber(operator)}
                    aria-label={`Copy ${label} payment number`}
                    className="mt-2 flex min-h-[40px] w-full items-center justify-center gap-1 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-700 disabled:opacity-50"
                  >
                    {copiedNetwork === operator ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copiedNetwork === operator ? 'Copied' : 'Copy number'}
                  </button>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500">
            Zamtel Kwacha is not supported yet. Use MTN Mobile Money or Airtel Money.
          </p>
        </fieldset>

        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>No automatic activation.</strong> After you submit, your status shows Pending
            Verification. CountUp Pro starts only when an administrator confirms your payment.
          </p>
        </div>

        <form onSubmit={(event) => void submitPayment(event)} className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-700">
            Payment method
            <select
              value={network}
              onChange={(event) => setNetwork(event.target.value as ManualPaymentNetwork)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="mtn">MTN Mobile Money</option>
              <option value="airtel">Airtel Money</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Amount paid (K)
            <input
              value={amountPaid}
              onChange={(event) => setAmountPaid(event.target.value)}
              required
              inputMode="decimal"
              autoComplete="off"
              placeholder="99.99"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-900"
            />
            <span className="mt-1 block text-[11px] font-normal text-slate-500">
              CountUp Pro costs K99.99 for 30 days.
            </span>
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Transaction reference
            <input
              value={transactionReference}
              onChange={(event) => setTransactionReference(event.target.value)}
              required
              minLength={5}
              maxLength={50}
              autoComplete="off"
              placeholder="Reference from your operator receipt"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm font-mono"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Payment phone number
            <input
              value={payerPhone}
              onChange={(event) => setPayerPhone(event.target.value)}
              required
              inputMode="tel"
              autoComplete="tel"
              placeholder="e.g. 0977 123 456"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Date paid
            <input
              type="date"
              value={paymentDate}
              onChange={(event) => setPaymentDate(event.target.value)}
              required
              max={localToday()}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
            />
          </label>
          <div className="text-xs font-semibold text-slate-700">
            <span>Payment screenshot (optional)</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="Payment screenshot (optional)"
              onChange={(event) => void handleScreenshotSelected(event)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-emerald-50 file:px-2 file:py-1 file:text-xs file:font-bold file:text-emerald-900"
            />
            {isReadingScreenshot && (
              <span className="mt-1 block text-[11px] font-normal text-slate-500">
                Preparing screenshot…
              </span>
            )}
            {screenshotData && (
              <div className="mt-2 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                <img
                  src={screenshotData}
                  alt="Payment screenshot preview"
                  className="h-12 w-12 rounded object-cover"
                />
                <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-emerald-900">
                  {screenshotName || 'Payment screenshot attached'}
                </span>
                <button
                  type="button"
                  onClick={removeScreenshot}
                  aria-label="Remove payment screenshot"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-emerald-300 bg-white text-emerald-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {screenshotError && (
              <span role="alert" className="mt-1 block text-[11px] font-semibold text-rose-700">
                {screenshotError}
              </span>
            )}
            <span className="mt-1 flex items-center gap-1 text-[11px] font-normal text-slate-500">
              <ImagePlus className="h-3.5 w-3.5" /> PNG, JPEG or WebP. The image is sent only for
              payment verification.
            </span>
          </div>
          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={isSubmitting || hasPendingPayment || isReadingScreenshot}
              className="min-h-[48px] w-full rounded-xl bg-emerald-900 px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting
                ? 'Submitting…'
                : hasPendingPayment
                  ? 'Pending Verification'
                  : 'Submit payment for verification'}
            </button>
          </div>
        </form>
        {hasPendingPayment && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-900">
            Pending Verification. A payment is already awaiting administrator review. Do not send
            another payment yet.
          </p>
        )}
        {success && (
          <p
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900"
          >
            Payment submitted. Your status is Pending Verification. CountUp Pro will activate only
            after an administrator confirms the payment.
          </p>
        )}
      </section>

      <section className="space-y-2" aria-labelledby="payment-history-title">
        <h2 id="payment-history-title" className="font-bold text-slate-900">
          Your payment history
        </h2>
        {ownHistory.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">
            No payment submissions yet.
          </p>
        ) : (
          ownHistory.map((payment: SubscriptionPayment) => (
            <article
              key={payment.id}
              className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <strong className="text-slate-900">
                  {paymentStatusLabel[payment.status] || payment.status}
                </strong>
                <span className="font-bold tabular-nums">
                  K {(payment.amountNgwee / 100).toFixed(2)}
                </span>
              </div>
              <p className="mt-1 break-all font-mono text-slate-700">
                Reference: {payment.transactionReference}
              </p>
              {payment.paymentScreenshotData && (
                <p className="mt-1 text-slate-500">Screenshot attached</p>
              )}
              {payment.rejectionReason && (
                <p className="mt-1 text-rose-800">Reason: {payment.rejectionReason}</p>
              )}
              {payment.subscriptionExpiryAt && (
                <p className="mt-1 text-emerald-800">
                  Approved · expires {new Date(payment.subscriptionExpiryAt).toLocaleDateString()}
                </p>
              )}
            </article>
          ))
        )}
      </section>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
        <h2 className="font-bold text-slate-900">Included with CountUp Pro</h2>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          <li>Sales and stock records</li>
          <li>Credit book and payment history</li>
          <li>Expenses and reports</li>
          <li>Offline-first shop workflow</li>
        </ul>
      </div>
    </div>
  );
};
