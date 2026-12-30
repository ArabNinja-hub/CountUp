/**
 * Rotating supporting lines and transparent pricing notes for the CountUp
 * authentication front door. Kept as stable module-level constants so the
 * flip animation never resets on an unrelated React render.
 */

export const SIGN_IN_ROTATING_MESSAGES = [
  'Your business. Your numbers. Under control.',
  'Know what comes in and what goes out.',
  'Keep track of every sale and every payment.',
  'Run your shop with confidence.',
  'Everything your shop needs, in one place.',
] as const;

export const REGISTER_ROTATING_MESSAGES = [
  'A smarter way to manage your shop.',
  'Track sales. Monitor stock. Manage credit.',
  'Stop guessing. Start knowing your numbers.',
  'Build better business habits with CountUp.',
  'Your business deserves better bookkeeping.',
] as const;

/** Plain, honest pricing facts shown on both entry screens. */
export const AUTH_TRUST_MESSAGES = {
  trial: '14-day free trial',
  price: 'K99.99/month after the trial',
  manualPayments: 'No automatic subscription payments',
  recordsRetained: 'Shop records remain available after subscription expiry',
  pricingEyebrow: 'Simple, transparent pricing',
} as const;
