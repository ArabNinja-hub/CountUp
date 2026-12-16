# CountUp on Cloudflare Workers

CountUp's production Worker is named `countup` and is configured to serve the
app at [`https://mycountup.com/`](https://mycountup.com/) once the domain is
active and this Worker config is deployed. Its `workers.dev` address remains a
fallback. The custom domain is declared in `wrangler.toml`; no app asset paths
need to contain the hostname.

| Setting | Value | Why |
| --- | --- | --- |
| `name` | `countup` | Worker name in the Cloudflare dashboard. |
| `routes` | `mycountup.com` with `custom_domain = true` | Provisions the apex custom domain for this Worker. Cloudflare manages its DNS record and TLS certificate. |
| `[build] command` | `npm run build:workers` | Runs `VITE_SITE_TARGET=workers VITE_BASE_PATH=/ vite build` before deployment. |
| `[assets] directory` | `./dist` | Serves the built static site and its security headers. |
| `[assets] not_found_handling` | `single-page-application` | Deep links such as `/reports` return `index.html` with HTTP `200`. |

`workers_dev = true` keeps the `workers.dev` fallback enabled. `www.mycountup.com`
is not configured; add it as a second custom domain only if you want that host too.

## First-time custom domain setup

1. In Cloudflare, confirm `mycountup.com` is an active zone in the same account
   that owns the `countup` Worker. A domain purchase alone does not deploy the
   app.
2. Deploy the current Worker configuration (`npx wrangler deploy`, or let the
   configured Cloudflare Workers Builds deployment run). The deployment
   identity needs permission to manage the Worker and the zone's custom-domain
   DNS/TLS setup.
3. In **Workers & Pages → countup → Settings → Domains & Routes**, verify that
   `mycountup.com` is attached and active. Cloudflare creates the required DNS
   record and issues TLS automatically. If attachment reports a DNS conflict,
   remove the conflicting record for `mycountup.com` in **DNS → Records** and
   retry. Do not point the apex at a guessed IP address.
4. Open `https://mycountup.com/` and check a deep link such as
   `https://mycountup.com/reports`. DNS and certificate provisioning can take a
   little time.

The app is already built for `/` (`VITE_BASE_PATH=/`), so the hostname does not
need to be embedded in React code. OAuth/password-reset return URLs use the
current browser origin automatically.

## Update the authentication allowlists

Before relying on production sign-in from the new host:

- **Cloudflare Turnstile:** add `mycountup.com` to the widget's allowed
  hostnames. Keep the `workers.dev` hostname there if you still use the fallback.
- **Supabase → Authentication → URL Configuration:** set the production **Site
  URL** to `https://mycountup.com` and add `https://mycountup.com/**` to
  **Redirect URLs**. If users should sign in from the `workers.dev` fallback,
  add its exact host (`https://countup.ronisherbwalya.workers.dev/**`) too.
- **Supabase Edge Function secrets:** set `ALLOWED_ORIGIN` to the exact origin
  `https://mycountup.com` (no trailing slash). If you need both the custom
  domain and `workers.dev`, include both origins, comma-separated.

These are dashboard settings, not values to hard-code into the frontend. Keep
staging origins in the staging Supabase project rather than widening production
allowlists.

## Do not add the Pages SPA rewrite

`/* /index.html 200` in `_redirects` is a Cloudflare Pages rule. Workers reject
it with `Invalid _redirects configuration ... Infinite loop detected`
(code `10021`) and the deploy fails. `npm run build:workers` writes a
Workers-safe `_redirects` file, and `single-page-application` does the fallback.

## Environment variables

A Worker that serves static assets has no dashboard field for build variables,
so the build does not depend on any. `src/config/publicEnv.ts` contains the
public Supabase URL, publishable key and Turnstile site key, and `vite.config.ts`
pins the Content-Security-Policy `connect-src` host from the same Supabase URL.

A `VITE_*` environment variable still wins when one is set (local development
or Cloudflare Pages). Keep the rule: public keys only. Never commit
`service_role` or any secret to that file.

## Check a build locally

```bash
npm run build:workers
npx wrangler dev      # open http://127.0.0.1:8787/reports
```

`npx wrangler deploy --dry-run` validates the Worker bundle without publishing.
