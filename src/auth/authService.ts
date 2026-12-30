import type { Session, User as SupabaseUser } from '@supabase/supabase-js';
import { normalizeZambianPhoneE164 } from '../../shared/authSecurity';
import type { DomainShopRecord, PendingPinResetSummary } from '../../shared/edgeAuthDomain';
import type { PlatformAlertRow } from '../data/database.types';
import { isSupabaseConfigured, openedPasswordRecoveryLink, supabase } from '../supabase/client';
import type { Shop } from '../types';
import { takeAdminSignInCaptchaToken } from './adminCaptchaToken';
import {
  EMAIL_LINK_EXPIRED_MESSAGE,
  clearPendingEmailSignupLink,
  getOpenedEmailLinkLanding,
  isEmailLinkTokenConsumed,
  markEmailLinkTokenConsumed,
} from './emailLinkLanding';

export class AuthServiceError extends Error {
  readonly code: string;

  constructor(message: string, code = 'auth_error') {
    super(message);
    this.code = code;
  }
}

/**
 * Shapes a browser reports when the request never reached Supabase: a dropped
 * connection, a blocked request, or a server that is not running at all.
 */
const NETWORK_FAILURE_HINTS = [
  'failed to fetch',
  'fetch failed',
  'load failed',
  'networkerror',
  'network error',
  'network request failed',
  'err_connection',
  'err_network',
  'econnrefused',
  'enotfound',
  'etimedout',
  'connection refused',
  'timed out',
  'timeout',
];

/**
 * True when a failure came from the network rather than from what the person
 * typed. Without this, a dropped connection is reported as "that email and
 * password do not match", which sends shopkeepers to reset a password that was
 * never wrong.
 */
export function isNetworkAuthError(message: string | null | undefined): boolean {
  const lower = (message ?? '').trim().toLowerCase();
  if (!lower) return false;
  return NETWORK_FAILURE_HINTS.some((hint) => lower.includes(hint));
}

/** The one plain-words line shown whenever CountUp cannot reach its servers. */
export const AUTH_UNREACHABLE_MESSAGE =
  'We could not reach CountUp. Check your internet connection, then try again.';

/**
 * Turns the technical errors Supabase returns into plain words a shopkeeper can
 * act on. A raw string such as "Unable to get SMS provider" must never reach
 * the screen.
 */
export function friendlySmsSendError(message: string): string {
  const lower = message.toLowerCase();
  if (isNetworkAuthError(message)) return AUTH_UNREACHABLE_MESSAGE;
  if (lower.includes('captcha') || lower.includes('security check')) {
    return 'The security check expired. Complete it again, then try once more.';
  }
  if (lower.includes('rate limit') || lower.includes('too many') || lower.includes('429')) {
    return 'Too many codes were requested. Wait a few minutes, then try again.';
  }
  return 'We could not send the SMS code right now. Try again in a few minutes. If it still fails, contact CountUp support.';
}

/** Plain words for a wrong or expired SMS code. */
export function friendlySmsVerifyError(message: string): string {
  const lower = message.toLowerCase();
  if (isNetworkAuthError(message)) return AUTH_UNREACHABLE_MESSAGE;
  if (lower.includes('rate limit') || lower.includes('too many') || lower.includes('429')) {
    return 'Too many wrong codes. Wait a few minutes, then ask for a new code.';
  }
  return 'That code is wrong or has expired. Ask for a new code, then try again.';
}

/**
 * Plain words for a problem sending an email with a code or a reset link.
 * The shopkeeper must never see a raw Supabase string.
 */
export function friendlyEmailSendError(message: string): string {
  const lower = message.toLowerCase();
  if (isNetworkAuthError(message)) return AUTH_UNREACHABLE_MESSAGE;
  if (lower.includes('captcha') || lower.includes('security check')) {
    return 'The security check expired. Complete it again, then try once more.';
  }
  if (lower.includes('rate limit') || lower.includes('too many') || lower.includes('429')) {
    return 'Too many emails were requested. Wait a few minutes, then try again.';
  }
  if (lower.includes('smtp') || lower.includes('sending') || lower.includes('email provider')) {
    return 'We could not send the email right now. CountUp is still setting up its mail sender. Try again later, or contact CountUp support.';
  }
  return 'We could not send the email right now. Check the address, then try again in a few minutes.';
}

/** Plain words for a wrong or expired 6-digit email code. */
export function friendlyEmailCodeError(message: string): string {
  const lower = message.toLowerCase();
  if (isNetworkAuthError(message)) return AUTH_UNREACHABLE_MESSAGE;
  if (lower.includes('rate limit') || lower.includes('too many') || lower.includes('429')) {
    return 'Too many wrong codes. Wait a few minutes, then ask for a new code.';
  }
  if (lower.includes('expired')) {
    return 'That code has expired. Ask for a new code, then try again.';
  }
  return 'That code is wrong or has expired. Ask for a new code, then try again.';
}

/** Plain words for a refused sign-up. */
export function friendlySignUpError(message: string): string {
  const lower = message.toLowerCase();
  if (isNetworkAuthError(message)) return AUTH_UNREACHABLE_MESSAGE;
  if (lower.includes('already') || lower.includes('registered') || lower.includes('exists')) {
    return 'An account already uses this email. Sign in instead, or reset the password.';
  }
  if (lower.includes('password')) {
    return 'Choose a longer password: at least 12 characters.';
  }
  if (lower.includes('captcha') || lower.includes('security check')) {
    return 'Complete the security check, then try again.';
  }
  return 'We could not create the account right now. Try again in a few minutes.';
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Trims and checks an email address, in a plain-word error. */
export function normalizeEmail(raw: string): string {
  const email = raw.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new AuthServiceError(
      'Enter your email address, for example name@gmail.com.',
      'invalid_email'
    );
  }
  return email;
}

/** Phone numbers are no longer the account. Keep this only for old records. */
export function normalizePhoneFallback(raw: string): string {
  return normalizeZambianPhoneE164(raw);
}

export interface AuthUserIdentity {
  id: string;
  phone: string | null;
  email: string | null;
  aal?: 'aal1' | 'aal2';
  isPlatformAdmin: boolean;
  verifiedShopId: string | null;
}

export type AdminSignInOutcome =
  | { status: 'authenticated'; identity: AuthUserIdentity }
  | { status: 'mfa_verify_required'; factorId: string }
  | {
      status: 'mfa_enroll_required';
      factorId: string;
      qrCode: string;
      secret: string;
    };

export interface ShopUnlockStatus {
  hasShop: boolean;
  sessionVerified: boolean;
  isLockedOut: boolean;
  lockedUntil: string | null;
  isRecoveryLockedOut?: boolean;
  recoveryLockedUntil?: string | null;
  pendingPinReset?: PendingPinResetSummary | null;
}

function readClaimsFromSession(session: Session | null): {
  aal: 'aal1' | 'aal2';
  isPlatformAdmin: boolean;
  verifiedShopId: string | null;
} {
  if (!session) return { aal: 'aal1', isPlatformAdmin: false, verifiedShopId: null };
  let jwtAppMeta: Record<string, unknown> = {};
  let jwtAal: 'aal1' | 'aal2' = 'aal1';
  const parts = (session.access_token ?? '').split('.');
  if (parts.length === 3) {
    try {
      const padded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const decoded = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, '='));
      const parsed = JSON.parse(decoded) as {
        aal?: string;
        app_metadata?: Record<string, unknown>;
      };
      if (parsed.aal === 'aal2') {
        jwtAal = 'aal2';
      }
      if (parsed.app_metadata && typeof parsed.app_metadata === 'object') {
        jwtAppMeta = parsed.app_metadata;
      }
    } catch {
      // Ignore malformed token in non-JWT test doubles
    }
  }
  const userAppMeta = (session.user?.app_metadata ?? {}) as Record<string, unknown>;
  const hasAdminClaim = jwtAppMeta.platform_admin === true || userAppMeta.platform_admin === true;
  // Require TOTP MFA (aal2) for any session carrying platform_admin authority
  const isPlatformAdmin = hasAdminClaim && jwtAal === 'aal2';
  const rawShopId = jwtAppMeta.shop_id ?? userAppMeta.shop_id;
  const verifiedShopId = typeof rawShopId === 'string' && rawShopId ? rawShopId : null;
  return { aal: jwtAal, isPlatformAdmin, verifiedShopId };
}

export function mapSessionToIdentity(session: Session | null): AuthUserIdentity | null {
  if (!session?.user) return null;
  const { aal, isPlatformAdmin, verifiedShopId } = readClaimsFromSession(session);
  return {
    id: session.user.id,
    phone: session.user.phone ?? null,
    email: session.user.email ?? null,
    aal,
    isPlatformAdmin,
    verifiedShopId,
  };
}

export function mapDomainShopToClientShop(record: DomainShopRecord): Shop {
  const trialEndsMs = Date.parse(record.trial_ends_at);
  const planExpiryMs = Date.parse(record.plan_expiry_at);
  const salesAccessMs = Date.parse(record.sales_access_until);
  const startedMs = record.subscription_started_at
    ? Date.parse(record.subscription_started_at)
    : undefined;

  return {
    id: record.id,
    name: record.name,
    ownerPhone: record.owner_phone ?? '',
    contactPhone: record.contact_phone ?? undefined,
    ownerUid: record.owner_user_id,
    planStatus: record.plan_status === 'grace' ? 'active' : record.plan_status,
    planType: record.plan_type,
    createdAt: record.created_at,
    trialEndsAt: record.trial_ends_at,
    planExpiryDate: record.plan_expiry_at,
    trialEndsAtMs: Number.isFinite(trialEndsMs) ? trialEndsMs : undefined,
    planExpiryAtMs: Number.isFinite(planExpiryMs) ? planExpiryMs : undefined,
    salesAccessUntilMs: Number.isFinite(salesAccessMs) ? salesAccessMs : undefined,
    ...(record.pending_payment_id ? { pendingPaymentId: record.pending_payment_id } : {}),
    ...(record.subscription_started_at
      ? {
          subscriptionStartedAt: record.subscription_started_at,
          ...(Number.isFinite(startedMs) ? { subscriptionStartedAtMs: startedMs } : {}),
        }
      : {}),
    ...(record.subscription_payment_id
      ? { subscriptionPaymentId: record.subscription_payment_id }
      : {}),
    ...(record.status_before_suspension
      ? {
          statusBeforeSuspension:
            record.status_before_suspension === 'grace'
              ? ('active' as const)
              : record.status_before_suspension,
        }
      : {}),
    isDeactivated: record.is_deactivated,
    currency: 'ZMW',
    ...(record.momo_airtel_number ? { momoAirtelNumber: record.momo_airtel_number } : {}),
    ...(record.momo_mtn_number ? { momoMtnNumber: record.momo_mtn_number } : {}),
    ...(record.momo_zamtel_number ? { momoZamtelNumber: record.momo_zamtel_number } : {}),
    securityNotice: record.security_notice ?? null,
    securityNoticeAt: record.security_notice_at ?? null,
    subscriptionNotice: record.subscription_notice ?? null,
    subscriptionNoticeAt: record.subscription_notice_at ?? null,
  };
}

async function invokeEdgeFunction<TResponse>(
  functionName: string,
  body: Record<string, unknown>
): Promise<TResponse> {
  const { data, error } = await supabase.functions.invoke(functionName, { body });
  if (error) {
    const maybeContext = (error as { context?: Response }).context;
    if (maybeContext && typeof maybeContext.json === 'function') {
      try {
        const parsed = (await maybeContext.json()) as { error?: string; code?: string };
        if (parsed.error) {
          throw new AuthServiceError(parsed.error, parsed.code ?? 'edge_error');
        }
      } catch (inner) {
        if (inner instanceof AuthServiceError) throw inner;
      }
    }
    const code = (error as { code?: string }).code ?? 'edge_error';
    throw new AuthServiceError(
      error instanceof Error ? error.message : 'Could not complete server request.',
      code
    );
  }
  return data as TResponse;
}

let passwordRecoveryActive = openedPasswordRecoveryLink;
let passwordRecoveryListening = false;
const passwordRecoveryListeners = new Set<(active: boolean) => void>();

function setPasswordRecoveryActive(active: boolean): void {
  passwordRecoveryActive = active;
  passwordRecoveryListeners.forEach((listener) => listener(active));
}

function ensurePasswordRecoveryListener(): void {
  if (passwordRecoveryListening) return;
  passwordRecoveryListening = true;
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') setPasswordRecoveryActive(true);
  });
}

/** True while this page was opened from a "Reset password" email link. */
export function hasOpenedPasswordRecoveryLink(): boolean {
  ensurePasswordRecoveryListener();
  return passwordRecoveryActive;
}

/** Tells the app when a password reset link is opened or finished. */
export function subscribeToPasswordRecovery(listener: (active: boolean) => void): () => void {
  ensurePasswordRecoveryListener();
  passwordRecoveryListeners.add(listener);
  return () => {
    passwordRecoveryListeners.delete(listener);
  };
}

/**
 * Waits for the session that Supabase opens from an email link. The client
 * handles the URL hash asynchronously, so the first render can happen before
 * the session is ready. This never drops the person back to the sign-up form.
 */
export async function waitForEmailLinkSession(timeoutMs = 8000): Promise<AuthUserIdentity | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const immediate = mapSessionToIdentity(data?.session ?? null);
    if (immediate) return immediate;
  } catch {
    // Keep waiting for the auth event below.
  }
  return new Promise((resolve) => {
    let settled = false;
    const state: { timer?: ReturnType<typeof setTimeout> } = {};
    const subscription: { unsubscribe: () => void } = { unsubscribe: () => undefined };
    const finish = (identity: AuthUserIdentity | null) => {
      if (settled) return;
      settled = true;
      if (state.timer) clearTimeout(state.timer);
      subscription.unsubscribe();
      resolve(identity);
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) return;
      if (
        event === 'SIGNED_IN' ||
        event === 'INITIAL_SESSION' ||
        event === 'PASSWORD_RECOVERY' ||
        event === 'TOKEN_REFRESHED'
      ) {
        finish(mapSessionToIdentity(session));
      }
    });
    subscription.unsubscribe = () => data?.subscription?.unsubscribe();
    state.timer = setTimeout(() => finish(null), timeoutMs);
  });
}

export { EMAIL_LINK_EXPIRED_MESSAGE, clearPendingEmailSignupLink };

export async function getActiveAuthIdentity(): Promise<AuthUserIdentity | null> {
  const { data } = await supabase.auth.getSession();
  return mapSessionToIdentity(data.session);
}

export function subscribeToAuthIdentity(
  listener: (identity: AuthUserIdentity | null, rawUser: SupabaseUser | null) => void
): () => void {
  let active = true;
  void supabase.auth
    .getSession()
    .then(({ data }) => {
      if (active) listener(mapSessionToIdentity(data.session), data.session?.user ?? null);
    })
    .catch(() => {
      if (active) listener(null, null);
    });

  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    if (!active) return;
    listener(mapSessionToIdentity(session), session?.user ?? null);
  });

  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}

export async function requestPhoneOtp(
  rawPhone: string,
  captchaToken?: string
): Promise<{ phoneE164: string }> {
  const phoneE164 = normalizeZambianPhoneE164(rawPhone);

  // Enforce per-IP, per-phone, and fail-safe global daily SMS cap before GoTrue sends OTP
  if (isSupabaseConfigured()) {
    await invokeEdgeFunction<{ allowed: true; canonicalPhone: string }>('check-otp-rate-limit', {
      phone: phoneE164,
    });
  }

  const { error } = await supabase.auth.signInWithOtp({
    phone: phoneE164,
    options: captchaToken ? { captchaToken } : undefined,
  });
  if (error) {
    throw new AuthServiceError(
      friendlySmsSendError(error.message),
      error.code ?? 'otp_send_failed'
    );
  }
  return { phoneE164 };
}

export async function verifyPhoneOtp(
  rawPhone: string,
  otpToken: string
): Promise<AuthUserIdentity> {
  const phoneE164 = normalizeZambianPhoneE164(rawPhone);
  const cleanCode = otpToken.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new AuthServiceError('Enter the 6-digit code sent by SMS.', 'invalid_otp');
  }
  const { data, error } = await supabase.auth.verifyOtp({
    phone: phoneE164,
    token: cleanCode,
    type: 'sms',
  });
  if (error || !data.session) {
    throw new AuthServiceError(
      friendlySmsVerifyError(error?.message ?? ''),
      error?.code ?? 'otp_verify_failed'
    );
  }
  const identity = mapSessionToIdentity(data.session);
  if (!identity) {
    throw new AuthServiceError('Could not establish verified phone session.', 'no_session');
  }
  return identity;
}

export async function checkShopUnlockStatus(): Promise<ShopUnlockStatus> {
  return invokeEdgeFunction('unlock-shop-session', { action: 'status' });
}

export async function registerShopWithServer(input: {
  name: string;
  pin: string;
  contactPhone: string;
}): Promise<{ shop: Shop; recoveryCode: string; trialGranted: boolean }> {
  const res = await invokeEdgeFunction<{
    shop: DomainShopRecord;
    recoveryCode: string;
    trialGranted: boolean;
  }>('register-shop', input);

  // Refresh JWT so custom_access_token_hook injects app_metadata.shop_id for this verified session
  await supabase.auth.refreshSession().catch(() => undefined);

  return {
    shop: mapDomainShopToClientShop(res.shop),
    recoveryCode: res.recoveryCode,
    trialGranted: res.trialGranted,
  };
}

export async function unlockShopSessionWithPin(pin: string): Promise<{ shop: Shop }> {
  const res = await invokeEdgeFunction<{ shop: DomainShopRecord }>('unlock-shop-session', {
    action: 'unlock',
    pin,
  });

  await supabase.auth.refreshSession().catch(() => undefined);

  return { shop: mapDomainShopToClientShop(res.shop) };
}

export async function recoverShopPinWithCode(input: {
  recoveryCode: string;
  newPin: string;
}): Promise<{ shop: Shop; recoveryCode: string }> {
  const res = await invokeEdgeFunction<{
    shop: DomainShopRecord;
    recoveryCode: string;
  }>('recover-shop-pin', input);

  await supabase.auth.refreshSession().catch(() => undefined);

  return {
    shop: mapDomainShopToClientShop(res.shop),
    recoveryCode: res.recoveryCode,
  };
}

export async function completeApprovedShopPinReset(input: {
  newPin: string;
}): Promise<{ shop: Shop; recoveryCode: string }> {
  const res = await invokeEdgeFunction<{
    shop: DomainShopRecord;
    recoveryCode: string;
  }>('complete-approved-pin-reset', input);

  await supabase.auth.refreshSession().catch(() => undefined);

  return {
    shop: mapDomainShopToClientShop(res.shop),
    recoveryCode: res.recoveryCode,
  };
}

export async function changeShopPinOnServer(input: {
  currentPin: string;
  newPin: string;
}): Promise<void> {
  await invokeEdgeFunction<{ updated: true }>('change-shop-pin', input);
}

export async function revokeOtherShopSessionsOnServer(): Promise<{ revokedCount: number }> {
  const res = await invokeEdgeFunction<{ revokedCount: number }>('revoke-other-sessions', {});
  await supabase.auth.signOut({ scope: 'others' }).catch(() => undefined);
  return res;
}

export async function cancelPendingPinResetOnServer(): Promise<boolean> {
  const { data, error } = await supabase.rpc('cancel_pending_shop_pin_reset');
  if (error) {
    throw new AuthServiceError(error.message, error.code ?? 'rpc_failed');
  }
  return Boolean(data);
}

export async function deleteShopOnServer(input: {
  confirmationName: string;
  pin: string;
}): Promise<void> {
  await invokeEdgeFunction<{ deleted: true }>('delete-shop', input);
}

async function finalizeVerifiedAdminSession(): Promise<AuthUserIdentity> {
  const verifyRes = await invokeEdgeFunction<{ isAdmin: boolean }>('verify-platform-admin', {});
  if (!verifyRes.isAdmin) {
    throw new AuthServiceError(
      'This account is not authorized for platform administration.',
      'permission_denied'
    );
  }

  const refreshed = await supabase.auth.refreshSession();
  const identity = mapSessionToIdentity(refreshed.data.session);
  if (!identity || !identity.isPlatformAdmin) {
    throw new AuthServiceError(
      'Administrator MFA access could not be verified. Sign in again.',
      'permission_denied'
    );
  }
  return identity;
}

/**
 * Step 1 of Platform Admin Sign-In: verifies email + password, then requires
 * TOTP MFA (`aal2`). If the admin has not yet enrolled an authenticator app,
 * initiates TOTP enrollment and returns the QR code + secret.
 */
export async function signInPlatformAdmin(
  email: string,
  password: string,
  captchaToken?: string
): Promise<AdminSignInOutcome> {
  const turnstileToken = takeAdminSignInCaptchaToken(captchaToken);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
    ...(turnstileToken ? { options: { captchaToken: turnstileToken } } : {}),
  });
  if (error || !data.session) {
    const code = error?.code ?? 'invalid_credentials';
    if (code === 'captcha_failed' || (error?.message ?? '').includes('captcha')) {
      throw new AuthServiceError('Complete the security check, then try again.', 'captcha_failed');
    }
    throw new AuthServiceError(
      'The account or password is incorrect. Use the authorized platform account.',
      code
    );
  }

  try {
    const aalCheck = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aalCheck.error) {
      throw new AuthServiceError(aalCheck.error.message, 'mfa_error');
    }

    if (aalCheck.data.currentLevel === 'aal2') {
      const identity = await finalizeVerifiedAdminSession();
      return { status: 'authenticated', identity };
    }

    const factorsRes = await supabase.auth.mfa.listFactors();
    if (factorsRes.error) {
      throw new AuthServiceError(factorsRes.error.message, 'mfa_error');
    }

    const verifiedTotp = factorsRes.data.totp.find((f) => f.status === 'verified');
    if (verifiedTotp) {
      return { status: 'mfa_verify_required', factorId: verifiedTotp.id };
    }

    // Clean up any stale unverified factor from an abandoned enrollment before enrolling fresh
    for (const factor of factorsRes.data.all) {
      if (factor.status === 'unverified') {
        await supabase.auth.mfa.unenroll({ factorId: factor.id }).catch(() => undefined);
      }
    }

    const enrollRes = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'CountUp Platform Admin',
    });
    if (enrollRes.error || !enrollRes.data) {
      throw new AuthServiceError(
        enrollRes.error?.message ?? 'Could not set up two-factor authenticator.',
        'mfa_enroll_failed'
      );
    }

    return {
      status: 'mfa_enroll_required',
      factorId: enrollRes.data.id,
      qrCode: enrollRes.data.totp.qr_code,
      secret: enrollRes.data.totp.secret,
    };
  } catch (err) {
    await supabase.auth.signOut().catch(() => undefined);
    throw err;
  }
}

/**
 * Step 2 of Platform Admin Sign-In: verifies the 6-digit TOTP authenticator
 * code to elevate the session to `aal2`, then verifies platform_admin claim.
 */
export async function completePlatformAdminMfa(
  factorId: string,
  totpCode: string
): Promise<AuthUserIdentity> {
  const cleanCode = totpCode.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new AuthServiceError(
      'Enter the 6-digit code from your authenticator app.',
      'invalid_mfa_code'
    );
  }

  const verifyRes = await supabase.auth.mfa.challengeAndVerify({
    factorId,
    code: cleanCode,
  });
  if (verifyRes.error) {
    throw new AuthServiceError(
      'Invalid or expired 6-digit authenticator code. Try the current code shown in your app.',
      verifyRes.error.code ?? 'invalid_mfa_code'
    );
  }

  try {
    return await finalizeVerifiedAdminSession();
  } catch (err) {
    await supabase.auth.signOut().catch(() => undefined);
    throw err;
  }
}

export async function sendAdminPasswordReset(email: string, captchaToken?: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  // Only send-auth-email checks the token and sends the link. Do not also call
  // Supabase Auth here: the same Turnstile token works once, and Supabase
  // would send a second email.
  try {
    await sendAccountEmail(cleanEmail, 'recovery', captchaToken);
  } catch {
    throw new AuthServiceError(
      'We could not send the reset email. Contact CountUp support to reset your password.',
      'reset_failed'
    );
  }
}

export async function adminResetShopPinLockout(input: {
  shopId: string;
  identityCheckNote: string;
}): Promise<void> {
  await invokeEdgeFunction<{ reset: true }>('admin-reset-pin-lockout', input);
}

export async function adminInitiateShopPinReset(input: {
  shopId: string;
  identityCheckNote: string;
}): Promise<{ availableAt: string; expiresAt: string }> {
  return invokeEdgeFunction<{
    initiated: true;
    availableAt: string;
    expiresAt: string;
  }>('admin-initiate-pin-reset', input);
}

export async function fetchActivePlatformAlerts(): Promise<PlatformAlertRow[]> {
  const { data, error } = await supabase
    .from('platform_alerts')
    .select('*')
    .is('resolved_at', null)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data as PlatformAlertRow[];
}

export async function resolvePlatformAlertOnServer(alertId: string): Promise<void> {
  const { error } = await supabase.rpc('resolve_platform_alert', {
    p_alert_id: alertId,
  });
  if (error) {
    throw new AuthServiceError(error.message, error.code ?? 'rpc_failed');
  }
}

export async function reportClientSyncAlertOnServer(input: {
  shopId: string;
  category: 'sync_failure' | 'client_error';
  keySuffix: string;
  title: string;
  detail: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const { error } = await supabase.rpc('report_client_sync_alert', {
    p_shop_id: input.shopId,
    p_category: input.category,
    p_key_suffix: input.keySuffix,
    p_title: input.title,
    p_detail: input.detail,
    p_metadata: input.metadata ?? {},
  });
  if (error) {
    throw new AuthServiceError(error.message, error.code ?? 'rpc_failed');
  }
}

export async function acknowledgeShopSecurityNoticeOnServer(): Promise<void> {
  const { error } = await supabase.rpc('acknowledge_shop_security_notice');
  if (error) {
    throw new AuthServiceError(error.message, error.code ?? 'rpc_failed');
  }
}

export async function acknowledgeShopSubscriptionNoticeOnServer(): Promise<void> {
  const { error } = await supabase.rpc('acknowledge_shop_subscription_notice');
  if (error) {
    throw new AuthServiceError(error.message, error.code ?? 'rpc_failed');
  }
}

export async function fetchVerifiedShopFromServer(shopId: string): Promise<Shop | null> {
  const { data, error } = await supabase.from('shops').select('*').eq('id', shopId).maybeSingle();
  if (error || !data) return null;
  return mapDomainShopToClientShop(data as DomainShopRecord);
}

export async function fetchAllShopsForAdmin(): Promise<Shop[]> {
  const { data, error } = await supabase
    .from('shops')
    .select('*')
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return (data as DomainShopRecord[]).map(mapDomainShopToClientShop);
}

export async function signOutSupabase(): Promise<void> {
  await supabase.auth.signOut();
}

/* ------------------------------------------------------------------ *
 * Email sign-in: code, password, Google and password reset.
 * Email is the account. The 4-digit shop PIN still locks the shop.
 * ------------------------------------------------------------------ */

function appReturnUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${import.meta.env.BASE_URL ?? '/'}`;
}

/**
 * Sends a real account email through our own sender (Resend).
 * Supabase mail templates cannot be edited from the app, so CountUp sends its
 * own sign-up code, sign-in code and password reset link.
 */
async function sendAccountEmail(
  email: string,
  purpose: 'signup' | 'signin' | 'recovery',
  captchaToken?: string
): Promise<{ sent: boolean }> {
  try {
    const result = await invokeEdgeFunction<{ ok: boolean; sent?: boolean }>('send-auth-email', {
      email,
      purpose,
      ...(captchaToken ? { captchaToken } : {}),
    });
    return { sent: result?.sent !== false };
  } catch (err) {
    if (err instanceof AuthServiceError) {
      const lower = err.message.toLowerCase();
      if (isNetworkAuthError(err.message)) {
        throw new AuthServiceError(AUTH_UNREACHABLE_MESSAGE, err.code);
      }
      if (lower.includes('edge function') || lower.includes('network')) {
        throw new AuthServiceError(
          'We could not send the email right now. Try again in a minute.',
          err.code
        );
      }
      throw err;
    }
    throw new AuthServiceError(
      'We could not send the email right now. Try again in a minute.',
      'email_send_failed'
    );
  }
}

/** Sends a 6-digit sign-in code to an email address. */
export async function requestEmailCode(
  rawEmail: string,
  captchaToken?: string
): Promise<{ email: string }> {
  const email = normalizeEmail(rawEmail);
  // Only send-auth-email checks the token and sends the code. Supabase Auth
  // checks its own fresh token only for password sign-in.
  try {
    await sendAccountEmail(email, 'signin', captchaToken);
  } catch (err) {
    if (err instanceof AuthServiceError && err.code === 'user_not_found') {
      throw new AuthServiceError(
        'No CountUp account uses this email. Create an account first.',
        'user_not_found'
      );
    }
    throw err instanceof AuthServiceError
      ? err
      : new AuthServiceError(
          'We could not send the email right now. Try again in a minute.',
          'email_code_failed'
        );
  }
  return { email };
}

/** Checks the 6-digit code from the email and opens a signed-in session. */
export async function verifyEmailCode(rawEmail: string, code: string): Promise<AuthUserIdentity> {
  const email = normalizeEmail(rawEmail);
  const cleanCode = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new AuthServiceError('Enter the 6-digit code from the email.', 'invalid_code');
  }
  // Sign-up codes use type 'signup'. Sign-in codes can be type 'email' or
  // 'magiclink' because send-auth-email creates them with generateLink.
  let data = { session: null as Session | null };
  let error: { message?: string; code?: string } | null = null;
  for (const type of ['email', 'magiclink', 'signup'] as const) {
    const attempt = await supabase.auth.verifyOtp({
      email,
      token: cleanCode,
      type,
    });
    if (!attempt.error && attempt.data.session) {
      data = attempt.data;
      error = null;
      break;
    }
    if (attempt.error) error = attempt.error;
  }
  if (error || !data.session) {
    throw new AuthServiceError(
      friendlyEmailCodeError(error?.message ?? ''),
      error?.code ?? 'email_verify_failed'
    );
  }
  const identity = mapSessionToIdentity(data.session);
  if (!identity) {
    throw new AuthServiceError('Could not open a session. Try signing in again.', 'no_session');
  }
  return identity;
}

/**
 * Starts an email + password sign-up. Only send-auth-email checks the
 * security check token and sends the 6-digit code. The function is the only
 * Turnstile verifier for sign-up, so the single-use token goes there once and
 * Supabase Auth signUp is not called. The function creates the unconfirmed
 * account with a random server-side password. The password the owner chose is
 * saved only after they verify the code in their inbox, with
 * completeEmailSignupPassword.
 */
export async function signUpWithShopEmail(
  rawEmail: string,
  password: string,
  captchaToken?: string
): Promise<{ needsEmailCode: boolean; identity: AuthUserIdentity | null }> {
  const email = normalizeEmail(rawEmail);
  if (password.length < 12) {
    throw new AuthServiceError('Use at least 12 characters for your password.', 'weak_password');
  }
  try {
    await sendAccountEmail(email, 'signup', captchaToken);
  } catch (err) {
    const detail =
      err instanceof AuthServiceError
        ? err.message
        : 'We could not send the code email right now. Try again in a minute.';
    throw new AuthServiceError(
      detail,
      err instanceof AuthServiceError ? err.code : 'email_code_failed'
    );
  }
  return { needsEmailCode: true, identity: null };
}

/**
 * Saves the password chosen on the sign-up form after verifyEmailCode has
 * opened a session from the email code. Call this only on the sign-up path,
 * never on normal sign-in. If it fails, the session stays open so the owner
 * can try again without losing the registration.
 *
 * An optional full name is stored in Supabase Auth's own `user_metadata`
 * (never in app_metadata or RLS-sensitive claims), so no schema or policy
 * changes are needed.
 */
export async function completeEmailSignupPassword(
  password: string,
  fullName?: string
): Promise<void> {
  if (password.length < 12) {
    throw new AuthServiceError('Use at least 12 characters for your password.', 'weak_password');
  }
  const cleanName = fullName?.trim();
  const { error } = await supabase.auth.updateUser({
    password,
    ...(cleanName ? { data: { full_name: cleanName } } : {}),
  });
  if (error) {
    const code = error.code ?? '';
    const lower = (error.message ?? '').toLowerCase();
    // The account may already have this exact password from an older sign-up
    // flow. Supabase refuses to set the same value again; treat it as saved.
    if (code === 'same_password' || lower.includes('should be different from the old password')) {
      await supabase.auth.refreshSession().catch(() => undefined);
      return;
    }
    if (
      code === 'weak_password' ||
      code === 'password_too_short' ||
      lower.includes('weak') ||
      lower.includes('too short') ||
      lower.includes('at least 12') ||
      lower.includes('password should be')
    ) {
      throw new AuthServiceError(
        'Choose a longer, stronger password: at least 12 characters.',
        'weak_password'
      );
    }
    if (
      code === 'session_expired' ||
      code === 'no_session' ||
      code === 'session_missing' ||
      code === 'invalid_jwt' ||
      code === 'bad_jwt' ||
      lower.includes('session') ||
      lower.includes('jwt') ||
      lower.includes('not authenticated')
    ) {
      throw new AuthServiceError(
        'Your sign-up session has ended. Get a new code, then try again.',
        'session_expired'
      );
    }
    throw new AuthServiceError(
      isNetworkAuthError(error.message)
        ? AUTH_UNREACHABLE_MESSAGE
        : 'We could not save your password right now. Try again in a minute.',
      error.code ?? 'password_save_failed'
    );
  }
  await supabase.auth.refreshSession().catch(() => undefined);
}

/** Signs in with email and password. */
export async function signInWithShopEmailPassword(
  rawEmail: string,
  password: string,
  captchaToken?: string
): Promise<AuthUserIdentity> {
  const email = normalizeEmail(rawEmail);
  if (!password) {
    throw new AuthServiceError('Enter your password.', 'missing_password');
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
    ...(captchaToken ? { options: { captchaToken } } : {}),
  });
  if (error || !data.session) {
    const message = (error?.message ?? '').toLowerCase();
    if (message.includes('email not confirmed')) {
      throw new AuthServiceError(
        'Confirm your email first: use the 6-digit code we sent you.',
        'email_not_confirmed'
      );
    }
    if (message.includes('captcha')) {
      throw new AuthServiceError('Complete the security check, then try again.', 'captcha_failed');
    }
    if (isNetworkAuthError(error?.message)) {
      throw new AuthServiceError(AUTH_UNREACHABLE_MESSAGE, 'network_error');
    }
    throw new AuthServiceError(
      'That email and password do not match. Check them, or reset the password.',
      error?.code ?? 'invalid_credentials'
    );
  }
  const identity = mapSessionToIdentity(data.session);
  if (!identity) {
    throw new AuthServiceError('Could not open a session. Try signing in again.', 'no_session');
  }
  return identity;
}

/** Sends a password reset link to the email address. */
export async function sendShopPasswordResetEmail(
  rawEmail: string,
  captchaToken?: string
): Promise<void> {
  const email = normalizeEmail(rawEmail);
  // Only send-auth-email checks the token and sends the link. Unknown emails
  // report success there so the form does not reveal them.
  try {
    await sendAccountEmail(email, 'recovery', captchaToken);
  } catch (err) {
    throw err instanceof AuthServiceError
      ? err
      : new AuthServiceError(
          'We could not send the reset email right now. Try again in a minute.',
          'reset_failed'
        );
  }
}

/**
 * Sets a new password after the person follows the reset link.
 * For an app link with token_hash, the token is checked only here, when the
 * person submits the form, so a mail scanner that opens the page uses nothing.
 */
export async function updatePasswordAfterReset(password: string): Promise<void> {
  if (password.length < 12) {
    throw new AuthServiceError('Use at least 12 characters for your password.', 'weak_password');
  }
  const landing = getOpenedEmailLinkLanding();
  if (landing.kind === 'recovery' && landing.tokenHash) {
    if (!isEmailLinkTokenConsumed(landing.tokenHash)) {
      const { data, error } = await supabase.auth.verifyOtp({
        type: 'recovery',
        token_hash: landing.tokenHash,
      });
      if (error || !data?.session) {
        throw new AuthServiceError(EMAIL_LINK_EXPIRED_MESSAGE, 'email_link_expired');
      }
      markEmailLinkTokenConsumed(landing.tokenHash);
    }
  } else if (landing.kind === 'recovery' && !landing.tokenHash) {
    // Implicit link: wait for Supabase to settle the recovery session.
    const { data } = await supabase.auth.getSession();
    if (!data?.session) {
      const identity = await waitForEmailLinkSession();
      if (!identity) {
        throw new AuthServiceError(EMAIL_LINK_EXPIRED_MESSAGE, 'email_link_expired');
      }
    }
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    throw new AuthServiceError(
      friendlyEmailSendError(error.message),
      error.code ?? 'password_update_failed'
    );
  }
  await supabase.auth.refreshSession().catch(() => undefined);
  setPasswordRecoveryActive(false);
}

/** Optional: hands the browser to Google, then Supabase returns a session. */
export async function startGoogleSignIn(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: appReturnUrl() || undefined,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) {
    throw new AuthServiceError(
      isNetworkAuthError(error.message)
        ? AUTH_UNREACHABLE_MESSAGE
        : 'Google sign-in is not ready yet. Use your email for now.',
      error.code ?? 'google_sign_in_failed'
    );
  }
}

/** Signs out of every device, not only this one. */
export async function signOutEverywhere(): Promise<void> {
  await supabase.auth.signOut({ scope: 'global' }).catch(() => undefined);
}
