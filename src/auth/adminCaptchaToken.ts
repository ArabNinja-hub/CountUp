/**
 * Holds the Cloudflare Turnstile token for the next platform-admin password
 * attempt. Supabase Auth rejects password sign-in without a captcha token, and
 * the token is produced by the widget just before the form calls sign-in.
 *
 * It lives in its own module so the admin panel and the auth service can share
 * it without widening the auth service surface.
 */
let pendingToken: string | undefined;

export function setAdminSignInCaptchaToken(token?: string): void {
  pendingToken = token?.trim() || undefined;
}

/** Returns the token once and clears it, so one token is used for one attempt. */
export function takeAdminSignInCaptchaToken(explicit?: string): string | undefined {
  const token = (explicit ?? pendingToken)?.trim();
  pendingToken = undefined;
  return token || undefined;
}
