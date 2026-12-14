/**
 * Single source of truth for the subpath the app is served from.
 *
 * - Cloudflare Pages (`CF_PAGES=1` or `VITE_BASE_PATH=/`) serves the site from
 *   the domain root `'/'` (`https://<project>.pages.dev/` or custom domain).
 * - Cloudflare Workers (`WORKERS_CI=1` or `VITE_SITE_TARGET=workers`) serves the
 *   site from the domain root too (`https://countup.<subdomain>.workers.dev/`).
 * - GitHub Pages hosts project sites at `https://<owner>.github.io/<repo>/`, so
 *   when none of those are set, the default remains `'/CountUp/'`.
 *
 * Always normalized with leading and trailing slashes ('/' or '/subpath/').
 */
function normalizeBasePath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '/') return '/';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

const isCloudflareRoot =
  process.env.CF_PAGES === '1' ||
  process.env.WORKERS_CI === '1' ||
  process.env.VITE_SITE_TARGET === 'workers';

export const BASE_PATH = normalizeBasePath(
  process.env.VITE_BASE_PATH ?? (isCloudflareRoot ? '/' : '/CountUp/')
);
