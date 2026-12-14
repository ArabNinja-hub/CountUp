/**
 * Public browser settings committed to the repository.
 *
 * The Cloudflare Worker (`wrangler.toml`) serves static assets only, so its
 * build has no dashboard field for build variables. Without these defaults the
 * Worker bundle fell back to `http://127.0.0.1:54321` and a placeholder key, so
 * sign-in could not reach Supabase and the Turnstile widget never rendered.
 *
 * All three values are public by design and already ship in the browser bundle:
 * - the Supabase publishable key is protected by Row-Level Security, never a
 *   `service_role` key;
 * - a Turnstile site key is a public widget identifier.
 *
 * A `VITE_*` environment variable still wins when one is set, so local dev and
 * Cloudflare Pages keep working as before.
 */
export const PUBLIC_SUPABASE_URL = 'https://upnhsfjpkocoaziwuptx.supabase.co';
export const PUBLIC_SUPABASE_ANON_KEY = 'sb_publishable_1ybv4tEuT44cvWnRrXzbng_3bbiLQNy';
export const PUBLIC_TURNSTILE_SITE_KEY = '0x4AAAAAAGQdICJzb99fxDeU';
