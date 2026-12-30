export type EmailLinkKind =
  'none' | 'recovery' | 'signup' | 'email_link' | 'error' | 'oauth' | 'oauth_error';

export interface EmailLinkLanding {
  kind: EmailLinkKind;
  type: string | null;
  tokenHash: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

export const EMAIL_LINK_EXPIRED_MESSAGE =
  'This link has expired or was already used. Get a new link and try again.';

const PENDING_SIGNUP_KEY = 'countup_email_signup_link_pending';

const EMPTY_LANDING: EmailLinkLanding = {
  kind: 'none',
  type: null,
  tokenHash: null,
  errorCode: null,
  errorDescription: null,
};

/** Reads the email-link type, token hash and redirect error from the URL. */
export function parseEmailLinkLanding(hash: string, search: string): EmailLinkLanding {
  const hashParams = new URLSearchParams((hash ?? '').replace(/^#/, ''));
  const searchParams = new URLSearchParams((search ?? '').replace(/^\?/, ''));
  const read = (key: string) => hashParams.get(key) ?? searchParams.get(key);

  const rawType = (read('type') ?? '').trim().toLowerCase();
  const type = rawType || null;
  const tokenHash = (read('token_hash') ?? '').trim() || null;
  const errorCode = (read('error_code') ?? read('error') ?? '').trim() || null;
  const errorDescription = (read('error_description') ?? '').trim() || null;

  const hasOAuthToken = Boolean(
    (read('access_token') ?? '').trim() ||
    (read('code') ?? '').trim() ||
    (read('provider_token') ?? '').trim()
  );

  if (errorCode || errorDescription) {
    // A Google sign-in error has no email-link type and no OTP error code.
    // Keep the email-link error wording for expired and used email links.
    const looksLikeEmailLinkError =
      Boolean(type) ||
      errorCode === 'otp_expired' ||
      /link|token|expired|confirm|signup/i.test(errorDescription ?? '');
    return {
      kind: looksLikeEmailLinkError ? 'error' : 'oauth_error',
      type,
      tokenHash,
      errorCode,
      errorDescription,
    };
  }
  if (!type && hasOAuthToken) {
    return { kind: 'oauth', type: null, tokenHash, errorCode: null, errorDescription: null };
  }
  if (type === 'recovery') {
    return { kind: 'recovery', type, tokenHash, errorCode: null, errorDescription: null };
  }
  if (type === 'signup') {
    return { kind: 'signup', type, tokenHash, errorCode: null, errorDescription: null };
  }
  if (type === 'magiclink' || type === 'email' || type === 'email_change' || type === 'invite') {
    return { kind: 'email_link', type, tokenHash, errorCode: null, errorDescription: null };
  }
  return { kind: 'none', type, tokenHash, errorCode: null, errorDescription: null };
}

let capturedLanding: EmailLinkLanding = EMPTY_LANDING;
let consumedTokenHash: string | null = null;

/**
 * Reads the URL once, before the Supabase client can consume the hash.
 * Pass hash and search to set the captured value explicitly (for tests).
 */
export function captureEmailLinkLanding(hash?: string, search?: string): EmailLinkLanding {
  if (hash === undefined && search === undefined) {
    if (typeof window === 'undefined') return capturedLanding;
    capturedLanding = parseEmailLinkLanding(
      window.location.hash ?? '',
      window.location.search ?? ''
    );
    return capturedLanding;
  }
  capturedLanding = parseEmailLinkLanding(hash ?? '', search ?? '');
  return capturedLanding;
}

/** Returns the current URL landing, or the one captured before the client started. */
export function getOpenedEmailLinkLanding(): EmailLinkLanding {
  if (typeof window !== 'undefined') {
    const current = parseEmailLinkLanding(window.location.hash ?? '', window.location.search ?? '');
    if (current.kind !== 'none') return current;
  }
  return capturedLanding;
}

/** Remembers that the shopkeeper came from a sign-up link and has not finished yet. */
export function markEmailSignupLinkPending(): void {
  try {
    if (typeof window !== 'undefined') window.sessionStorage.setItem(PENDING_SIGNUP_KEY, '1');
  } catch {
    // Storage can be blocked in private mode; the URL still carries the link.
  }
}

export function hasPendingEmailSignupLink(): boolean {
  try {
    return (
      typeof window !== 'undefined' && window.sessionStorage.getItem(PENDING_SIGNUP_KEY) === '1'
    );
  } catch {
    return false;
  }
}

export function clearPendingEmailSignupLink(): void {
  try {
    if (typeof window !== 'undefined') window.sessionStorage.removeItem(PENDING_SIGNUP_KEY);
  } catch {
    // Ignore blocked storage.
  }
}

/** A token hash is single use: after one successful verify it is not sent again. */
export function markEmailLinkTokenConsumed(tokenHash: string): void {
  consumedTokenHash = tokenHash;
  if (capturedLanding.tokenHash === tokenHash) {
    capturedLanding = { ...capturedLanding, tokenHash: null };
  }
}

export function isEmailLinkTokenConsumed(tokenHash: string): boolean {
  return consumedTokenHash === tokenHash;
}

/** Removes token and error parameters from the address bar after the link is handled. */
export function clearEmailLinkParamsFromUrl(): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    const keys = [
      'token_hash',
      'type',
      'error',
      'error_code',
      'error_description',
      'access_token',
      'refresh_token',
      'expires_in',
      'expires_at',
      'token_type',
      'provider_token',
      'code',
    ];
    let changed = false;
    for (const key of keys) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (url.hash) {
      const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
      let hashChanged = false;
      for (const key of keys) {
        if (hashParams.has(key)) {
          hashParams.delete(key);
          hashChanged = true;
        }
      }
      if (hashChanged) {
        const rest = hashParams.toString();
        url.hash = rest ? `#${rest}` : '';
        changed = true;
      }
    }
    if (changed) {
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // Ignore history errors in restricted webviews.
  }
}
