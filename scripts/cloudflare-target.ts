import { writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * True when this build targets a Cloudflare Worker with static assets
 * (`wrangler.toml`) instead of Cloudflare Pages or GitHub Pages.
 *
 * Workers Builds sets `WORKERS_CI=1`; `npm run build:workers` sets
 * `VITE_SITE_TARGET=workers` for local builds.
 */
export function isWorkersTarget(): boolean {
  return process.env.VITE_SITE_TARGET === 'workers' || process.env.WORKERS_CI === '1';
}

const PAGES_REDIRECTS = [
  '# Cloudflare Pages Single-Page Application fallback:',
  '# Static files in dist/ always take precedence; unmatched deep links serve index.html (200).',
  '/* /index.html 200',
  '',
].join('\n');

const WORKERS_REDIRECTS = [
  '# Cloudflare Workers single-page routing comes from wrangler.toml:',
  '#   [assets] not_found_handling = "single-page-application"',
  '# A "/* /index.html 200" rule here is rejected by Workers (error 10021).',
  '',
].join('\n');

/**
 * Writes `dist/_redirects` for the hosting target.
 *
 * Cloudflare Workers reject the Pages SPA rewrite `/* /index.html 200` with
 * "Invalid _redirects configuration ... Infinite loop detected" (code 10021)
 * and refuse to deploy. Workers get the same behaviour from
 * `[assets] not_found_handling = "single-page-application"` in `wrangler.toml`,
 * so a Workers build writes a comment file instead.
 *
 * The file is written after the bundle so the copy of `public/_redirects` can
 * never win, whatever order Vite uses for public files.
 */
export async function writeRedirectsFile(outDir: string): Promise<void> {
  const contents = isWorkersTarget() ? WORKERS_REDIRECTS : PAGES_REDIRECTS;
  await writeFile(path.join(outDir, '_redirects'), contents, 'utf8');
}
