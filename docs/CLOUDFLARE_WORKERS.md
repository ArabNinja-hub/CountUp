# CountUp on Cloudflare Workers

The site also deploys to a Cloudflare Worker named `countup`
(`https://countup.<your-subdomain>.workers.dev/`). The settings are in
`wrangler.toml`, so the Cloudflare dashboard needs no build wiring.

| Setting | Value | Why |
| --- | --- | --- |
| `name` | `countup` | Must match the Worker name in the Cloudflare dashboard. |
| `[build] command` | `npm run build:workers` | Runs `VITE_SITE_TARGET=workers VITE_BASE_PATH=/ vite build`, so asset URLs start at `/` and `dist/` is fresh before each deploy. |
| `[assets] directory` | `./dist` | Workers serves the built site as static assets, so `dist/_headers` (CSP and the other security headers) still applies. |
| `[assets] not_found_handling` | `single-page-application` | Deep links such as `/reports` return `index.html` with HTTP `200`. |

`wrangler deploy` (the Workers Builds deploy command) runs the build above
first, so a deploy never ships a stale `dist/`.

## Do not add the Pages SPA rewrite

`/* /index.html 200` in `_redirects` is a Cloudflare Pages rule. Workers reject
it with `Invalid _redirects configuration ... Infinite loop detected`
(code `10021`) and the deploy fails. `npm run build:workers` writes a
Workers-safe `_redirects` file, and `single-page-application` does the fallback.

## Environment variables

A Worker that serves static assets only has no field for build variables, so
the build does not depend on any. `src/config/publicEnv.ts` commits the public
Supabase URL, the Supabase publishable key and the Turnstile site key, and
`vite.config.ts` pins the Content-Security-Policy `connect-src` host from the
same value.

A `VITE_*` environment variable still wins when one is set (local dev,
Cloudflare Pages), so nothing here blocks overrides. Keep the rule: public keys
only. Never commit `service_role` or any secret to that file.

One dashboard step remains: add the `workers.dev` host name to the Turnstile
widget, or the "are you human" check cannot load on that address.

## Check a build locally

```bash
npm run build:workers
npx wrangler dev      # open http://127.0.0.1:8787/reports
```

`npx wrangler deploy --dry-run` validates `wrangler.toml` without publishing.
