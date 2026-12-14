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

/**
 * Writes a Workers-safe `_redirects` file.
 *
 * Cloudflare Workers reject the Pages SPA rewrite `/* /index.html 200` with
 * "Invalid _redirects configuration ... Infinite loop detected" (code 10021)
 * and refuse to deploy. Workers get the same behaviour from
 * `[assets] not_found_handling = "single-page-application"` in `wrangler.toml`,
 * so the Pages-only rule is replaced with a comment file.
 */
export async function writeWorkersRedirectsFile(outDir: string): Promise<void> {
  const contents = [
    '# Cloudflare Workers single-page routing comes from wrangler.toml:',
    '#   [assets] not_found_handling = "single-page-application"',
    '# A "/* /index.html 200" rule here is rejected by Workers (error 10021).',
    '',
  ].join('\n');
  await writeFile(path.join(outDir, '_redirects'), contents, 'utf8');
}
