import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EXPIRY_WARNING_DAYS,
  GRACE_PERIOD_DAYS,
  TRIAL_DURATION_DAYS,
  getSubscriptionInfo,
} from '../config/plans';
import { SUBSCRIPTION_PLAN_TERMS } from '../../shared/subscriptionPlans';
import { PLAN_CATALOG } from '../../packages/shared/src/plan-catalog';
import { SYSTEM_CONFIG_DEFAULTS } from '../../packages/shared/src/system-config';

/**
 * All dates are built from a frozen "now" so the day maths is deterministic.
 * `NOW` is a fixed instant; helpers express offsets in whole days from it.
 */
const NOW = new Date('2026-06-15T12:00:00.000Z');

const DAY_MS = 24 * 60 * 60 * 1000;

/** ISO string `days` away from NOW (negative = in the past). */
const fromNow = (days: number): string => new Date(NOW.getTime() + days * DAY_MS).toISOString();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getSubscriptionInfo — trial', () => {
  it('is on trial with the full period left on day zero', () => {
    const info = getSubscriptionInfo(fromNow(0));
    expect(info.status).toBe('trial');
    expect(info.daysRemaining).toBe(TRIAL_DURATION_DAYS);
    expect(info.canRecordSales).toBe(true);
    expect(info.isWarningPeriod).toBe(false);
  });

  it('counts down the days remaining during the trial', () => {
    const info = getSubscriptionInfo(fromNow(-10));
    expect(info.status).toBe('trial');
    expect(info.daysRemaining).toBe(TRIAL_DURATION_DAYS - 10);
    expect(info.canRecordSales).toBe(true);
  });

  it('warns during the last days before expiry', () => {
    const info = getSubscriptionInfo(fromNow(-(TRIAL_DURATION_DAYS - EXPIRY_WARNING_DAYS)));
    expect(info.status).toBe('trial');
    expect(info.daysRemaining).toBe(EXPIRY_WARNING_DAYS);
    expect(info.isWarningPeriod).toBe(true);
  });

  it('shows Trial Expired once the expiry day passes', () => {
    const info = getSubscriptionInfo(fromNow(-(TRIAL_DURATION_DAYS + 1)));
    expect(info.status).toBe('trial_expired');
    expect(info.daysRemaining).toBe(-1);
    expect(info.graceDaysRemaining).toBe(0);
    expect(info.canRecordSales).toBe(false);
    expect(info.isWarningPeriod).toBe(false);
  });

  it('stays Trial Expired after the trial ends', () => {
    const info = getSubscriptionInfo(fromNow(-(TRIAL_DURATION_DAYS + GRACE_PERIOD_DAYS)));
    expect(info.status).toBe('trial_expired');
    expect(info.graceDaysRemaining).toBe(0);
    expect(info.canRecordSales).toBe(false);
  });

  it('flags a trial status from the shop record as a trial', () => {
    const info = getSubscriptionInfo(fromNow(-5), fromNow(20), 'trial');
    expect(info.status).toBe('trial');
    expect(info.daysRemaining).toBe(20);
  });
});

describe('getSubscriptionInfo — active plan', () => {
  it('is active while the paid period is running', () => {
    const info = getSubscriptionInfo(fromNow(-40), fromNow(20), 'active');
    expect(info.status).toBe('active');
    expect(info.daysRemaining).toBe(20);
    expect(info.canRecordSales).toBe(true);
    expect(info.isWarningPeriod).toBe(false);
  });

  it('warns in the final days of a paid plan', () => {
    const info = getSubscriptionInfo(fromNow(-25), fromNow(EXPIRY_WARNING_DAYS), 'active');
    expect(info.status).toBe('active');
    expect(info.isWarningPeriod).toBe(true);
  });

  it('uses the provided expiry date rather than the trial window', () => {
    const expiry = fromNow(90);
    const info = getSubscriptionInfo(fromNow(-200), expiry, 'active');
    expect(info.status).toBe('active');
    expect(info.daysRemaining).toBe(90);
    expect(info.effectiveExpiry.toISOString()).toBe(expiry);
  });
});

describe('getSubscriptionInfo — edge days', () => {
  it('treats the exact expiry instant as expired, not active', () => {
    const info = getSubscriptionInfo(fromNow(-10), fromNow(0), 'active');
    expect(info.daysRemaining).toBe(0);
    expect(info.status).toBe('expired');
    expect(info.canRecordSales).toBe(false);
  });

  it('still counts one day left in the last millisecond before expiry', () => {
    const expiry = new Date(NOW.getTime() + 1).toISOString();
    const info = getSubscriptionInfo(fromNow(-10), expiry, 'active');
    expect(info.daysRemaining).toBe(1);
    expect(info.status).toBe('active');
  });

  it('has no grace window: access ends at the expiry instant', () => {
    const beforeExpiry = getSubscriptionInfo(fromNow(-10), fromNow(1), 'active');
    expect(beforeExpiry.status).toBe('active');
    expect(beforeExpiry.graceDaysRemaining).toBe(0);

    const atExpiry = getSubscriptionInfo(fromNow(-10), fromNow(0), 'active');
    expect(atExpiry.status).toBe('expired');
    expect(atExpiry.canRecordSales).toBe(false);
  });

  it('reports a large negative balance for long-dead shops without throwing', () => {
    const info = getSubscriptionInfo(fromNow(-400), fromNow(-300), 'active');
    expect(info.status).toBe('expired');
    expect(info.daysRemaining).toBe(-300);
    expect(Number.isFinite(info.graceDaysRemaining)).toBe(true);
  });

  it('defaults to a trial window when no expiry is supplied', () => {
    const info = getSubscriptionInfo(fromNow(-TRIAL_DURATION_DAYS + 5));
    expect(info.status).toBe('trial');
    expect(info.daysRemaining).toBe(5);
    expect(info.effectiveExpiry.getTime()).toBe(
      new Date(fromNow(-TRIAL_DURATION_DAYS + 5)).getTime() + TRIAL_DURATION_DAYS * DAY_MS
    );
  });
});

describe('getSubscriptionInfo — canRecordSales contract', () => {
  it.each([
    ['trial', fromNow(1), undefined, true],
    ['active', fromNow(10), 'active' as const, true],
    ['expired', fromNow(-1), 'active' as const, false],
    ['expired_at_zero', fromNow(0), 'active' as const, false],
    ['trial_expired', fromNow(-1), 'trial' as const, false],
  ])('%s canRecordSales=%s', (_label, expiry, status, expected) => {
    const info = getSubscriptionInfo(fromNow(-60), expiry, status);
    expect(info.canRecordSales).toBe(expected);
  });
});

describe('apps/api backend catalogue guard', () => {
  // packages/shared duplicates these values for the in-development
  // apps/api backend (see packages/shared/src/plan-catalog.ts). If the live
  // frontend catalogue ever changes, this guard fails and forces the backend
  // catalogue, its migration seeds and this test to be reconciled together.
  it('matches plan prices and durations with @countup/shared', () => {
    for (const planId of ['monthly', 'quarterly', 'biannual'] as const) {
      expect(PLAN_CATALOG[planId].priceNgwee).toBe(SUBSCRIPTION_PLAN_TERMS[planId].priceNgwee);
      expect(PLAN_CATALOG[planId].months).toBe(SUBSCRIPTION_PLAN_TERMS[planId].months);
    }
  });

  it('matches trial/warning/grace defaults with @countup/shared system config', () => {
    const byKey = new Map(SYSTEM_CONFIG_DEFAULTS.map((entry) => [entry.key, entry.value]));
    expect(byKey.get('trial_duration_days')).toBe(TRIAL_DURATION_DAYS);
    expect(byKey.get('expiry_warning_days')).toBe(EXPIRY_WARNING_DAYS);
    expect(byKey.get('grace_period_days')).toBe(GRACE_PERIOD_DAYS);
  });
});
