# Countup — Zambian Kiosk Sales & Stock Book

**Countup** is a mobile-first Point-of-Sale and shop-management web app built for
Zambian kiosks, market stalls, and small shops. It works in **Zambian Kwacha (K)**,
saves ordinary shop entries offline on a phone, and queues them for cloud sync.

> Record a sale in seconds, track credit customers, manage stock, log expenses, and
> see your daily profit — all in English, Bemba, or Nyanja.

---

## Instruction manual

Open **Help** on the sign-in page or the **?** button in your shop for the built-in,
offline guide. The complete step-by-step manual is in [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

## Features

- **Quick Sell** — tap items, choose Cash / Mobile Money / Credit, done in ~15s.
- **Stock Book** — products, cost prices, low-stock warnings, stock movements, adjustments and reversible archives.
- **Credit Book** — customer statements, balances, repayments and WhatsApp reminders in 3 languages.
- **Reports** — daily / weekly / monthly sales, profit, cash vs. Mobile Money, top sellers, expenses and printable PDFs with a CountUp watermark.
- **Data tools** — JSON and CSV exports, plus an additive import for legacy backups.
- **Subscriptions** — 14-day free trial, then one plan: K99.99 for 30 days, paid manually through MTN or Airtel Mobile Money. An administrator reviews each payment.
- **Offline-first** — after the app has loaded online once, it reopens offline. Entries are saved locally and queued for sync.
- **Localized** — English, Ichibemba and Chinyanja.
- **Platform admin** — the owner can see every shop, extend plans and suspend a shop.
- **Sign-in** — phone + 4-digit PIN, or email + code. Passwords need 12+ characters. Cloudflare Turnstile bot check protects sign-in.

Every new shop starts with an **empty** stock book. There is no sample data, demo
shop or pre-filled inventory.

---

## Tech stack

| Layer       | Technology                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------- |
| UI          | React 19 + TypeScript + Tailwind CSS v4                                                         |
| Build / dev | Vite 8 (`@vitejs/plugin-react`, `@tailwindcss/vite`); `tsx` runs `server.ts` for dev and static serving |
| Tests       | Vitest + jsdom + Testing Library; `scripts/test-supabase-rls.mjs` for end-to-end RLS            |
| Cloud data  | Supabase — PostgreSQL, Auth, Row Level Security and Edge Functions (`supabase/`)                |
| Hosting     | Cloudflare Worker `countup` serving `dist/` (`wrangler.toml`), Cloudflare Pages project `countup-zambia`, GitHub Pages as a stopgap |
| Mobile      | Capacitor Android shell (`zm.countup.shop`) — see [docs/CAPACITOR_ANDROID.md](docs/CAPACITOR_ANDROID.md) |

Firebase / Firestore is not part of the app; the only remaining mention is a test
that keeps it out of the Content-Security-Policy.

---

## Getting Started

### Prerequisites

- Node.js 22 or newer — `npm` is enough for every command below.
- Optional: Bun. The Cloudflare deploy workflow installs with
  `bun install --frozen-lockfile` from the committed `bun.lock`.
- Optional: the Supabase CLI (`supabase start`) for the RLS suite.

### Install

```bash
npm install        # the repository has no package-lock.json committed
```

### Run (development)

```bash
npm run dev
# http://localhost:3000/  (set PORT to override)
```

`npm run dev` and `npm start` both run `server.ts` through `tsx`: in development it
mounts Vite in middleware mode, and with `NODE_ENV=production` it serves the built
`dist/` under the base path baked into the build (`base-path.ts`).

### Build & serve

| Command                    | What it does                                                                     |
| -------------------------- | -------------------------------------------------------------------------------- |
| `npm run build`            | Vite build into `./dist`                                                          |
| `npm run build:cloudflare` | Root-path build for Cloudflare Pages (`VITE_BASE_PATH=/`)                          |
| `npm run build:workers`    | Root-path build for the Cloudflare Worker `countup`                                |
| `npm run build:mobile`     | Root-path build that `npm run cap:sync` copies into the Android project            |
| `npm run preview`          | Vite preview of `./dist`                                                           |
| `npm run start`            | Serve `./dist` through `server.ts` (set `NODE_ENV=production`)                     |
| `npm run clean`            | Remove `dist/` and `server.js`                                                     |

`npm run build` bakes in the `/CountUp/` base path unless `VITE_BASE_PATH` is set, or
`CF_PAGES=1`, `WORKERS_CI=1` or `VITE_SITE_TARGET=workers` marks a root-path target —
see `base-path.ts`.

### Checks

| Command                     | What it does                                                        |
| --------------------------- | ------------------------------------------------------------------- |
| `npm run typecheck`         | `tsc --noEmit` over the whole repository                            |
| `npm run lint`              | ESLint (`lint:fix` to auto-fix)                                     |
| `npm run format:check`      | Prettier check (`format` to rewrite)                                |
| `npm test`                  | Full Vitest suite once (`test:watch` for watch mode)                |
| `npm run check`             | `typecheck` + `lint` + `test`                                       |
| `npm run test:rls:supabase` | End-to-end RLS, session binding and MFA suite against a local stack |

`scripts/test-supabase-rls.mjs` refuses to run against anything that is not
`127.0.0.1` / `localhost`; start the stack with `supabase start` first, then export
`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` from
`supabase status -o env`.

`npm test` runs everything matching `src/**/*.test.{ts,tsx}` and
`supabase/**/*.test.ts`, so the function-level suites (for example
`supabase/functions/send-auth-email/sendAuthEmailSecurity.test.ts`) are part of the
same run.

### Edge function bundle check

Every Edge Function entry point must bundle before it can be deployed. This is the
same command [`.github/workflows/edge-functions.yml`](.github/workflows/edge-functions.yml)
runs on every pull request:

```bash
npx --yes esbuild@0.28.2 supabase/functions/*/index.ts \
  --bundle --format=esm --platform=neutral --target=esnext \
  --external:'npm:*' --outdir=/tmp/edge-functions --log-level=warning
```

`npm:` specifiers stay external (Supabase resolves them when it deploys), so the
check needs no secrets and no network after install. It fails on a missing file, a
missing export, or a syntax error anywhere in the function graph, including
`supabase/functions/_shared/` and `shared/`.

---

## Backend (`supabase/`)

The cloud side is Supabase and lives entirely in `supabase/`. Nothing here is
deployed by this repository's CI; the workflows only verify it.

| Path                         | Contents                                                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `supabase/migrations/`       | 19 SQL migrations: schema, RLS policies, write RPCs, the custom access-token hook, data backup/restore support |
| `supabase/functions/`        | 19 Edge Functions plus `_shared/` (`http.ts` for CORS/auth/service-role clients, `sms.ts` for SMS providers)   |
| `supabase/config.toml`       | Local stack settings, the custom access-token hook, and the functions that run with `verify_jwt = false`      |

The 19 functions are `admin-initiate-pin-reset`, `admin-reset-pin-lockout`,
`change-shop-pin`, `check-otp-rate-limit`, `complete-approved-pin-reset`,
`delete-shop`, `extend-shop-subscription`, `get-payment-instructions`,
`recover-shop-pin`, `register-shop`, `review-subscription-payment`,
`revoke-other-sessions`, `send-auth-email`, `send-lifecycle-emails`,
`send-sms-hook`, `set-shop-suspended`, `submit-subscription-payment`,
`unlock-shop-session` and `verify-platform-admin`.

`send-sms-hook`, `send-lifecycle-emails` and `send-auth-email` disable the platform
JWT check in `supabase/config.toml` because each one proves its caller some other
way: a Standard Webhooks signature, an `x-cron-secret` header, or a publishable-key
call with rate limits inside the function.

The browser talks to Supabase only through `src/supabase/client.ts`. Reads go
through `src/data/shopReadRepository.ts`, writes through the RPCs in
`src/data/shopWriteRpc.ts`, and shared domain rules used by both the app and the
functions live in `shared/`. Setup and secrets are covered in
[docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) and
[docs/AUTH_AND_SMS_SETUP.md](docs/AUTH_AND_SMS_SETUP.md); deploy the functions with
`supabase functions deploy` as described there.

---

## Deployment

### Cloudflare Worker (production site)

`wrangler.toml` defines the Worker `countup`, which serves the static build:

- `routes` attach `mycountup.com` and `www.mycountup.com` as custom domains
  (`workers_dev = true` keeps the `workers.dev` address as a fallback).
- `[build] command` runs `npm run build:workers` before each deploy.
- `[assets] directory` is `./dist`, with
  `not_found_handling = "single-page-application"` so deep links reach the app.
- `[previews]` stays empty because Workers Builds runs branch previews.

One-time setup is in [docs/CLOUDFLARE_WORKERS.md](docs/CLOUDFLARE_WORKERS.md); sign-in
also needs the matching Turnstile and Supabase allowlists.

### Cloudflare Pages

The Pages project `countup-zambia` is built with `npm run build:cloudflare` (root base
path) and deployed from `.github/workflows/deploy-cloudflare.yml` alongside the Worker.

### GitHub Pages (stopgap)

`.github/workflows/deploy-pages.yml` publishes the `/CountUp/` build to the `gh-pages`
branch so `https://ArabNinja-hub.github.io/CountUp/` keeps working while Cloudflare is
the primary target.

### Workflows (`.github/workflows/`)

| Workflow                | Purpose                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| `checks.yml`            | Type-check, lint, format check, tests, then both hosting builds plus artifact checks     |
| `supabase-rls.yml`      | Boots a local Supabase stack and runs `scripts/test-supabase-rls.mjs`                    |
| `edge-functions.yml`    | Bundles every Edge Function entry point (no secrets, no deploy)                          |
| `deploy-cloudflare.yml` | Builds and deploys the Worker and Pages project once Cloudflare secrets exist            |
| `deploy-pages.yml`      | Publishes `dist/` to `gh-pages`                                                          |
| `generate-lockfile.yml` | Manual helper that regenerates `package-lock.json` from `package.json`                   |

---

## Configuration

Copy `.env.example` to `.env.local` for local development. Only public values belong
in the browser build: the Supabase URL, the publishable/anon key, the Turnstile site
key and `VITE_BASE_PATH`. `src/config/publicEnv.ts` carries committed public defaults,
so a build works without any repository secrets; environment variables always win.

Never put the Supabase service role key, PIN pepper, SMS provider keys or the Turnstile
secret in a client file — they are Supabase function secrets and dashboard settings.
The commented `DATABASE_URL` / `AUTH_PEPPER` / `CSRF_SECRET` block at the bottom of
`.env.example` is left over from a retired Node API and is not read by any code here.

---

## Project Structure

```
CountUp/
├── .github/workflows/        # Checks, RLS suite, Edge Function bundle, deploys
├── docs/                     # User guide, setup, security and validation notes, ADRs
├── public/                   # Brand images, manifest, robots/sitemap, headers, redirects
├── scripts/                  # Vite plugins and helpers (offline shell, headers, Cloudflare target)
├── shared/                   # Domain rules shared by the app and the Edge Functions
├── src/                      # React app (components, context, data, auth, i18n, services, utils)
├── supabase/                 # config.toml, migrations/ and functions/ (+ functions/_shared)
├── base-path.ts              # Single source of truth for the served subpath
├── capacitor.config.ts       # Android shell settings (appId zm.countup.shop)
├── index.html                # Vite entry document
├── server.ts                 # Express dev server and static host for dist/
├── vite.config.ts            # Build config plus app-shell, headers and security plugins
├── vitest.config.ts          # Test runner config
├── wrangler.toml             # Cloudflare Worker configuration
├── eslint.config.js          # Lint rules
├── tsconfig.json             # TypeScript configuration
└── package.json              # Scripts and dependencies
```

## Documentation

- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) — how to run a shop on CountUp.
- [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) — project setup, migrations, secrets.
- [docs/AUTH_AND_SMS_SETUP.md](docs/AUTH_AND_SMS_SETUP.md) — sign-in, email and SMS providers.
- [docs/CLOUDFLARE_WORKERS.md](docs/CLOUDFLARE_WORKERS.md) and
  [docs/CLOUDFLARE_SETUP.md](docs/CLOUDFLARE_SETUP.md) — hosting and DNS.
- [docs/CAPACITOR_ANDROID.md](docs/CAPACITOR_ANDROID.md) — building the Android shell.
- [docs/OFFLINE_GRACE_WINDOW.md](docs/OFFLINE_GRACE_WINDOW.md) and
  [docs/PHASE3_SYNC_PLAN.md](docs/PHASE3_SYNC_PLAN.md) — offline behaviour and sync design.
- [docs/adr/ADR-REGISTER.md](docs/adr/ADR-REGISTER.md) — architecture decision records.

---

## License

CountUp is licensed under the Apache License 2.0. The repository has no `LICENSE` file
yet; `src/App.tsx` carries the `SPDX-License-Identifier: Apache-2.0` header.
