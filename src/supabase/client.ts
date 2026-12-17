import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  PUBLIC_SUPABASE_ANON_KEY,
  PUBLIC_SUPABASE_URL,
  PUBLIC_TURNSTILE_SITE_KEY,
} from '../config/publicEnv';
import { AUTH_STORAGE_KEY, sessionAwareStorage } from './sessionScope';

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
 * A password reset link lands here with tokens in the URL hash.
 * supabase-js reads and clears that hash when the client starts, so check it
 * first and remember it. The app uses this to show the "set a new password"
 * screen instead of opening the shop.
 */
export const openedPasswordRecoveryLink: boolean = (() => {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash ?? '';
  const search = window.location.search ?? '';
  return hash.includes('type=recovery') || search.includes('type=recovery');
})();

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
