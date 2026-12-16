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
- **Subscriptions** — 30-day free trial, then monthly / 3-month / 6-month plans paid manually through MTN or Airtel Mobile Money. An administrator reviews each payment.
- **Offline-first** — after the app has loaded online once, it reopens offline. Entries are saved locally and queued for sync.
- **Localized** — English, Ichibemba and Chinyanja.
- **Platform admin** — the owner can see every shop, extend plans and suspend a shop.
- **Sign-in** — phone + 4-digit PIN, or email + code. Passwords need 12+ characters. Cloudflare Turnstile bot check protects sign-in.

Every new shop starts with an **empty** stock book. There is no sample data, demo
shop or pre-filled inventory.

---

## Tech Stack

| Layer       | Technology                                                       |
| ----------- | ---------------------------------------------------------------- |
| UI          | React 19 + TypeScript + Tailwind CSS v4                           |
| Build / Dev | Vite 8 (`@vitejs/plugin-react`, `@tailwindcss/vite`)              |
| Hosting     | Cloudflare Worker `countup` (static assets from `dist/`)          |
| Cloud data  | Supabase (PostgreSQL, Auth, RLS, Edge Functions) — `supabase/`    |
| API backend | `apps/api` Express + PostgreSQL service (migrations in `migrations/`) |
| Mobile      | Capacitor Android shell (`zm.countup.shop`) — see [docs/CAPACITOR_ANDROID.md](docs/CAPACITOR_ANDROID.md) |

Firebase / Firestore is no longer used. All Firebase files, rules and
Cloud Functions were removed.

---

## Getting Started

### Prerequisites

- Node.js 22 or newer
- Bun (the repository lockfile is `bun.lock`)

### Install

```bash
bun install
```

### Run (development)

```bash
npm run dev
# http://localhost:3000/  (set PORT to override)
```

### Build & Preview

```bash
npm run build            # outputs to ./dist
npm run build:workers    # root-path build used by the Cloudflare Worker
npm run preview          # Vite preview
npm run start            # serve dist/ via Express
```

### Checks

```bash
npm run typecheck        # frontend TypeScript
npm run typecheck:shared # packages/shared
npm run typecheck:api    # apps/api
npm run lint             # ESLint
npm run format:check     # Prettier
npm test                 # frontend Vitest suite
npm run test:db          # backend + PostgreSQL schema tests (in-memory PGlite)
npm run api:build        # bundle apps/api
npm run check            # typecheck + lint + tests
npm run check:api        # shared + api typecheck + test:db
```

---

## PostgreSQL backend (`apps/api`)

The backend lives in `apps/api` with shared domain code in `packages/shared`.
SQL migrations are in `migrations/` (0001–0008). Tests use an isolated in-memory
PGlite database and never touch a real server.

| Command | Purpose |
| --- | --- |
| `npm run api:dev` | Start the API server |
| `npm run api:build` | Bundle the API and admin CLI into `apps/api/dist/` |
| `npm run db:migrate` | Apply pending migrations (`DATABASE_URL`) |
| `npm run db:migrate:down` | Roll back the last migration |
| `npm run db:status` | Show migration status |
| `npm run admin:bootstrap` | One-time offline admin bootstrap |
| `npm run admin:recover` | Break-glass admin recovery |
| `npm run test:db` | Backend and database tests (PGlite) |
| `npm run test:db:live` | Tests against a real PostgreSQL (`TEST_DATABASE_URL`) |

Backend environment variables (`DATABASE_URL`, `AUTH_PEPPER`, `CSRF_SECRET`,
`PUBLIC_APP_ORIGIN`, …) are documented in `.env.example`. Never commit real
secrets. See [docs/backend/M0-M1-REPORT.md](docs/backend/M0-M1-REPORT.md),
[docs/M2_AUTHENTICATION_IMPLEMENTATION.md](docs/M2_AUTHENTICATION_IMPLEMENTATION.md)
and [docs/M2_SECURITY_REMEDIATION.md](docs/M2_SECURITY_REMEDIATION.md).

---

## Supabase backend (`supabase/`)

The live web app talks to Supabase: SQL migrations and RLS policies in
`supabase/migrations/`, Edge Functions in `supabase/functions/`, and the client in
`src/supabase/`. Setup and security steps are in
[docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) and
[docs/AUTH_AND_SMS_SETUP.md](docs/AUTH_AND_SMS_SETUP.md).

---

## Configuration

Copy `.env.example` to `.env.local` for local development. The public Supabase
URL, publishable key and Turnstile site key have safe defaults in
`src/config/publicEnv.ts`; environment variables override them. Never put the
Supabase service role key, PIN pepper or SMS keys in client files.

---

## Deployment

**Cloudflare Workers** is configured to serve the production site at
[`https://mycountup.com/`](https://mycountup.com/) after the custom domain is
active and the Worker is deployed (the `workers.dev` address remains a
fallback). Settings are in `wrangler.toml`:

- `routes` attaches `mycountup.com` as a Cloudflare custom domain.
- `[build] command` runs `npm run build:workers` before each deploy.
- `[assets] directory` is `./dist`.
- `not_found_handling = "single-page-application"` handles deep links.

The domain must also be active in the same Cloudflare account as the Worker,
and sign-in requires the matching Turnstile and Supabase allowlists. See
[docs/CLOUDFLARE_WORKERS.md](docs/CLOUDFLARE_WORKERS.md) for the one-time
setup. The pull-request and `main` checks are in
`.github/workflows/checks.yml`; the backend/database checks are in
`.github/workflows/backend-db.yml`.

---

## Project Structure

```
CountUp/
├── apps/api/                 # Express + PostgreSQL API, auth, admin CLI and tests
├── packages/shared/          # Shared backend domain code (money, plans, config)
├── migrations/               # PostgreSQL migrations 0001–0008 (up/down)
├── supabase/                 # Supabase migrations, RLS policies and Edge Functions
├── src/                      # React app (components, context, data, auth, i18n, utils)
├── public/                   # Brand images, manifest, static files
├── scripts/                  # Build helpers (offline shell, Cloudflare target/headers)
├── docs/                     # User guide, setup, backend and security reports
├── wrangler.toml             # Cloudflare Worker configuration
├── vite.config.ts            # Vite build + app-shell emit
└── package.json              # Scripts and workspaces
```

---

## License

Licensed under the Apache License 2.0. See `SPDX-License-Identifier` headers in source files.
