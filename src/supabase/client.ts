import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  PUBLIC_SUPABASE_ANON_KEY,
  PUBLIC_SUPABASE_URL,
  PUBLIC_TURNSTILE_SITE_KEY,
} from '../config/publicEnv';
import { AUTH_STORAGE_KEY, sessionAwareStorage } from './sessionScope';
import { captureEmailLinkLanding } from '../auth/emailLinkLanding';

// `npm run dev` without a `.env.local` talks to a local Supabase stack.
// Production builds use the committed public project settings instead, because
// the static-assets Worker build has no place to store build variables.
const FALLBACK_DEV_URL = 'http://127.0.0.1:54321';
const FALLBACK_DEV_ANON_KEY = 'countup-dev-anon-key-placeholder';

const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const envAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
const envTurnstileSiteKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim();

const supabaseUrl = envUrl || (import.meta.env.DEV ? FALLBACK_DEV_URL : PUBLIC_SUPABASE_URL);
const supabaseAnonKey =
  envAnonKey || (import.meta.env.DEV ? FALLBACK_DEV_ANON_KEY : PUBLIC_SUPABASE_ANON_KEY);

if (typeof window !== 'undefined' && supabaseAnonKey.toLowerCase().includes('service_role')) {
  throw new Error('Security error: service_role key must never be used in client configuration.');
}

/**
 * Email links land here with a type, tokens or an error in the URL hash/search.
 * supabase-js reads and clears that URL when the client starts, so read it
 * first and remember what kind of link opened the app. The app uses this to
 * show the right next step instead of falling back to the sign-up form.
 */
export const openedEmailLinkLanding = captureEmailLinkLanding();
export const openedPasswordRecoveryLink: boolean = openedEmailLinkLanding.kind === 'recovery';
/** True when the page was opened by a Google OAuth return with tokens in the URL. */
export const openedOAuthReturn: boolean =
  openedEmailLinkLanding.kind === 'oauth' || openedEmailLinkLanding.kind === 'oauth_error';

/**
 * Browser Supabase client using the public anon/publishable key only.
 * Row-Level Security and Edge Function authorization enforce every access check.
 */
export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: AUTH_STORAGE_KEY,
    // Honours the "Remember me on this phone" choice on every token write.
    storage: sessionAwareStorage,
  },
});

export function getTurnstileSiteKey(): string {
  // Dev and test runs keep the widget off, so the form is usable without a
  // Cloudflare round trip; shipped builds always carry the public site key.
  if (envTurnstileSiteKey) return envTurnstileSiteKey;
  return import.meta.env.PROD ? PUBLIC_TURNSTILE_SITE_KEY : '';
}

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}
