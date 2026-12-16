export const TRIAL_DURATION_DAYS = 14;
export const SUBSCRIPTION_PERIOD_DAYS = 30;

export const OFFICIAL_MTN_PAYMENT_NUMBER = '+260962838581';
export const OFFICIAL_AIRTEL_PAYMENT_NUMBER = '+260778110879';
export const OFFICIAL_MTN_PAYMENT_NAME = 'Mwelwa Bwalya';
export const OFFICIAL_AIRTEL_PAYMENT_NAME = 'Ronisher Bwalya';
export const OFFICIAL_PAYMENT_NUMBERS = {
  mtn: OFFICIAL_MTN_PAYMENT_NUMBER,
  airtel: OFFICIAL_AIRTEL_PAYMENT_NUMBER,
} as const;
export const OFFICIAL_PAYMENT_NAMES = {
  mtn: OFFICIAL_MTN_PAYMENT_NAME,
  airtel: OFFICIAL_AIRTEL_PAYMENT_NAME,
} as const;

export const SUBSCRIPTION_PLAN_TERMS = {
  monthly: {
    name: 'CountUp Pro Monthly',
    months: 1,
    days: SUBSCRIPTION_PERIOD_DAYS,
    priceNgwee: 9999,
  },
  // Legacy plans stay readable so old approved payments can still be audited.
  quarterly: { name: '3 Months', months: 3, priceNgwee: 26900 },
  biannual: { name: '6 Months', months: 6, priceNgwee: 49900 },
} as const;

/** Plans a customer can buy today. CountUp Pro is sold as one monthly plan. */
export const AVAILABLE_PLAN_IDS = ['monthly'] as const;

export type SubscriptionPlanId = keyof typeof SUBSCRIPTION_PLAN_TERMS;
export type PlanBillingCycle = SubscriptionPlanId;
export type ManualPaymentNetwork = 'mtn' | 'airtel';
