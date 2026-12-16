import { PlanConfig } from '../types';
import {
  SUBSCRIPTION_PLAN_TERMS,
  TRIAL_DURATION_DAYS,
} from '../../shared/subscriptionPlans';

/**
 * =====================================================================
 * SUBSCRIPTION & PRICING CONFIGURATION
 * =====================================================================
 * Edit prices and trial durations in one central place below.
 * All prices are in Zambian Kwacha (K).
 */

export { TRIAL_DURATION_DAYS };
export const EXPIRY_WARNING_DAYS = 7; // 7-, 3-day and expiry-day in-app reminders
export const GRACE_PERIOD_DAYS = 0; // No grace period: expired means blocked

export const SUBSCRIPTION_PLANS: Record<string, PlanConfig> = {
  monthly: {
    id: 'monthly',
    name: SUBSCRIPTION_PLAN_TERMS.monthly.name,
    months: SUBSCRIPTION_PLAN_TERMS.monthly.months,
    priceKwacha: SUBSCRIPTION_PLAN_TERMS.monthly.priceNgwee / 100,
    monthlyRateKwacha: SUBSCRIPTION_PLAN_TERMS.monthly.priceNgwee / 100,
    description: 'K99.99 for 30 days. Manual Mobile Money. No auto-renewal.',
  },
  quarterly: {
    id: 'quarterly',
    name: SUBSCRIPTION_PLAN_TERMS.quarterly.name,
    months: SUBSCRIPTION_PLAN_TERMS.quarterly.months,
    priceKwacha: SUBSCRIPTION_PLAN_TERMS.quarterly.priceNgwee / 100,
    monthlyRateKwacha: SUBSCRIPTION_PLAN_TERMS.quarterly.priceNgwee / 100 / 3,
    discountBadge: 'Legacy plan',
    description: 'Legacy plan kept for earlier payment history.',
  },
  biannual: {
    id: 'biannual',
    name: SUBSCRIPTION_PLAN_TERMS.biannual.name,
    months: SUBSCRIPTION_PLAN_TERMS.biannual.months,
    priceKwacha: SUBSCRIPTION_PLAN_TERMS.biannual.priceNgwee / 100,
    monthlyRateKwacha: SUBSCRIPTION_PLAN_TERMS.biannual.priceNgwee / 100 / 6,
    discountBadge: 'Legacy plan',
    description: 'Legacy plan kept for earlier payment history.',
  },
};

/**
 * Helper to calculate subscription status and days remaining.
 */
export type SubscriptionDisplayStatus =
  | 'trial'
  | 'trial_expired'
  | 'pending_payment'
  | 'active'
  | 'expired'
  | 'rejected'
  | 'suspended';

export type RenewalReminderStage = '7_days' | '3_days' | 'expiry_day' | null;

const DAY_MS = 24 * 60 * 60 * 1000;

function reminderStageFor(expiryMs: number, nowMs: number): RenewalReminderStage {
  if (!Number.isFinite(expiryMs)) return null;
  const nowDate = new Date(nowMs);
  const expiryDate = new Date(expiryMs);
  const startNow = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate());
  const startExpiry = Date.UTC(
    expiryDate.getUTCFullYear(),
    expiryDate.getUTCMonth(),
    expiryDate.getUTCDate()
  );
  const calendarDays = Math.round((startExpiry - startNow) / DAY_MS);
  if (calendarDays === 7) return '7_days';
  if (calendarDays === 3) return '3_days';
  if (calendarDays === 0) return 'expiry_day';
  return null;
}

export function getSubscriptionInfo(
  createdAt: string,
  expiryDate?: string,
  currentStatus?: string,
  isDeactivated = false,
  _salesAccessUntilMs?: number,
  nowMs = Date.now(),
  planExpiryAtMs?: number
) {
  const now = nowMs;
  const effectiveExpiry = Number.isFinite(planExpiryAtMs)
    ? new Date(planExpiryAtMs as number)
    : expiryDate
      ? new Date(expiryDate)
      : new Date(new Date(createdAt).getTime() + TRIAL_DURATION_DAYS * DAY_MS);
  const expiryMs = effectiveExpiry.getTime();
  const diffMs = expiryMs - now;
  const diffDays = Math.ceil(diffMs / DAY_MS);
  const hasPaidAccess = now < expiryMs;

  let status: SubscriptionDisplayStatus;
  if (isDeactivated || currentStatus === 'suspended') {
    status = 'suspended';
  } else if (currentStatus === 'pending_payment' || currentStatus === 'manual_pending') {
    status = 'pending_payment';
  } else if (currentStatus === 'rejected') {
    status = 'rejected';
  } else if (currentStatus === 'trial' || (!currentStatus && !expiryDate)) {
    status = hasPaidAccess ? 'trial' : 'trial_expired';
  } else if (hasPaidAccess) {
    status = 'active';
  } else {
    status = 'expired';
  }

  const isWarningPeriod =
    status !== 'suspended' &&
    status !== 'expired' &&
    status !== 'trial_expired' &&
    diffDays > 0 &&
    diffDays <= EXPIRY_WARNING_DAYS;
  const canRecordSales =
    !isDeactivated && currentStatus !== 'suspended' && hasPaidAccess;
  const renewalReminder =
    status === 'trial' || status === 'active'
      ? reminderStageFor(expiryMs, now)
      : null;

  return {
    daysRemaining: diffDays,
    graceDaysRemaining: 0,
    effectiveExpiry,
    status,
    isWarningPeriod,
    canRecordSales,
    renewalReminder,
  };
}
