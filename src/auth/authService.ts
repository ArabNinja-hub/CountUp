import type { Session, User as SupabaseUser } from '@supabase/supabase-js';
import { normalizeZambianPhoneE164 } from '../../shared/authSecurity';
import type { DomainShopRecord, PendingPinResetSummary } from '../../shared/edgeAuthDomain';
import type { PlatformAlertRow } from '../data/database.types';
import { isSupabaseConfigured, openedPasswordRecoveryLink, supabase } from '../supabase/client';
import type { Shop } from '../types';
import { takeAdminSignInCaptchaToken } from './adminCaptchaToken';

export class AuthServiceError extends Error {
  readonly code: string;

  constructor(message: string, code = 'auth_error') {
    super(message);
    this.code = code;
  }
}

/**
 * Turns the technical errors Supabase returns into plain words a shopkeeper can
 * act on. A raw string such as "Unable to get SMS provider" must never reach
 * the screen.
 */
export function friendlySmsSendError(message: string): string {
  const lower = message.toLowerCase();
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
  if (lower.includes('already') || lower.includes('registered') || lower.includes('exists')) {
    return 'An account already uses this email. Sign in instead, or reset the password.';
  }
  if (lower.includes('password')) {
    return 'Choose a longer password: at least 8 characters.';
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

export async function sendAdminPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
  if (error && isCaptchaOrRateLimitError(error)) {
    throw new AuthServiceError(
      'We could not send the reset email. Contact CountUp support to reset your password.',
      error.code ?? 'reset_failed'
    );
  }
  try {
    await sendAccountEmail(cleanEmail, 'recovery');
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
  password?: string
): Promise<{ sent: boolean }> {
  try {
    const result = await invokeEdgeFunction<{ ok: boolean; sent?: boolean }>('send-auth-email', {
      email,
      purpose,
      ...(purpose === 'signup' && password ? { password } : {}),
    });
    return { sent: result?.sent !== false };
  } catch (err) {
    if (err instanceof AuthServiceError) {
      const lower = err.message.toLowerCase();
      if (
        lower.includes('edge function') ||
        lower.includes('failed to fetch') ||
        lower.includes('network')
      ) {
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

function isCaptchaOrRateLimitError(error: { message?: string; status?: number } | null): boolean {
  if (!error) return false;
  const lower = (error.message ?? '').toLowerCase();
  return (
    error.status === 429 ||
    lower.includes('captcha') ||
    lower.includes('security check') ||
    lower.includes('rate limit') ||
    lower.includes('too many')
  );
}

/** True when sign-up failed only because the Supabase mailer could not send. */
function isEmailSendFailure(message: string | undefined): boolean {
  const lower = (message ?? '').toLowerCase();
  return (
    lower.includes('sending') ||
    lower.includes('smtp') ||
    lower.includes('email provider') ||
    lower.includes('confirmation email') ||
    lower.includes('confirmation mail')
  );
}

/** Sends a 6-digit sign-in code to an email address. */
export async function requestEmailCode(
  rawEmail: string,
  captchaToken?: string
): Promise<{ email: string }> {
  const email = normalizeEmail(rawEmail);
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      ...(captchaToken ? { captchaToken } : {}),
    },
  });
  // Supabase still checks the security check (captcha) here. If only the
  // Supabase mailer failed, we still send the code with our own sender below.
  if (error && isCaptchaOrRateLimitError(error)) {
    throw new AuthServiceError(
      friendlyEmailSendError(error.message),
      error.code ?? 'email_code_failed'
    );
  }
  try {
    await sendAccountEmail(email, 'signin');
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
  const first = await supabase.auth.verifyOtp({
    email,
    token: cleanCode,
    type: 'email',
  });
  let data = first.data;
  let error = first.error;
  if (error || !data.session) {
    // A new sign-up gets a confirmation code. Supabase checks that code as
    // type 'signup', while a sign-in code is type 'email'.
    const signup = await supabase.auth.verifyOtp({
      email,
      token: cleanCode,
      type: 'signup',
    });
    if (!signup.error && signup.data.session) {
      data = signup.data;
      error = null;
    } else if (signup.error) {
      error = signup.error;
    }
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
 * Creates an email + password account.
 * When Supabase asks for email confirmation, no session comes back and the
 * screen must ask for the 6-digit code.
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
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: appReturnUrl() || undefined,
      ...(captchaToken ? { captchaToken } : {}),
    },
  });
  if (error) {
    if (!isEmailSendFailure(error.message)) {
      throw new AuthServiceError(friendlySignUpError(error.message), error.code ?? 'signup_failed');
    }
    // Supabase rolled the new account back because its mailer failed.
    // Create the account and the code with our own sender instead.
    try {
      await sendAccountEmail(email, 'signup', password);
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
  const identity = mapSessionToIdentity(data.session);
  const needsEmailCode = !identity;
  if (needsEmailCode) {
    try {
      await sendAccountEmail(email, 'signup');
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
  }
  return { needsEmailCode, identity };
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
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: appReturnUrl() || undefined,
    ...(captchaToken ? { captchaToken } : {}),
  });
  // Keep the security check from Supabase, but send the real link with our
  // own sender. Unknown emails report success so the form does not reveal them.
  if (error && isCaptchaOrRateLimitError(error)) {
    throw new AuthServiceError(friendlyEmailSendError(error.message), error.code ?? 'reset_failed');
  }
  try {
    await sendAccountEmail(email, 'recovery');
  } catch (err) {
    throw err instanceof AuthServiceError
      ? err
      : new AuthServiceError(
          'We could not send the reset email right now. Try again in a minute.',
          'reset_failed'
        );
  }
}

/** Sets a new password after the person follows the reset link. */
export async function updatePasswordAfterReset(password: string): Promise<void> {
  if (password.length < 12) {
    throw new AuthServiceError('Use at least 12 characters for your password.', 'weak_password');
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
      'Google sign-in is not ready yet. Use your email for now.',
      error.code ?? 'google_sign_in_failed'
    );
  }
}

/** Signs out of every device, not only this one. */
export async function signOutEverywhere(): Promise<void> {
  await supabase.auth.signOut({ scope: 'global' }).catch(() => undefined);
}
