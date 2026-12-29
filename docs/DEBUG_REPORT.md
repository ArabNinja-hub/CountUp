# CountUp — full-repository debug report

**Date:** 2026-12-29 · **Branch:** `arena/1c561849-countup` (base `92ab442`)
**Scope:** every subsystem — frontend (`src/`), Supabase edge functions + SQL
(`supabase/`, `shared/`), in-development backend (`apps/api`, `packages/shared`,
`migrations/`), build/tooling/CI (`.github/`, `vite.config.ts`, `server.ts`).

## Baseline before fixes

| Check | Result |
| --- | --- |
| `npm run typecheck` / `:shared` / `:api` | ✅ pass |
| `npm run lint`, `npm run format:check` | ✅ pass |
| `npm test` (frontend, 43 files) | ❌ **299 passed, 2 failed** — both in `src/data/__tests__/rls.test.ts` |
| `npm run test:db` (apps/api, 15 files) | ✅ 139 passed |
| `build`, `build:cloudflare`, `build:workers`, `api:build` | ✅ pass |
| Dev server + production Express server smoke test | ✅ pass |
| `npm audit` | ⚠️ 5 advisories (all dev-only, see F-08) |

---

## Fixed in this pass

### F-01 🔴 Time-bomb test fixtures — the 2 failing tests (root cause found)

`rls.test.ts` seeded shops with a hard-coded `now = 2026-11-20` and
`trialEnds = now + 30d = 2026-12-20`. The RLS update policy added in
`20261217000100_subscription_retention_hardening.sql` calls
`public.shop_write_access()`, which compares `plan_expiry_at` to the database
`clock_timestamp()`. Once real time passed 2026-12-20, the fixture shop became
"expired", so direct `UPDATE public.items …` as the owner silently affected
**0 rows** (RLS `USING` filters rather than errors) and two tests failed:

- *blocks direct client writes to invariant-bearing columns…* (`expected 0 to be 1`)
- *handles malformed JWT claims safely, supports updated_at cursor sync…* (row not returned)

This would pass before 2026-12-20 and fail forever after — a classic
date-dependent test. Same pattern (latent) in `phase3aReadSync.test.ts`
(fixed expiry `2026-12-20`, currently harmless only because it never writes).
**Fix:** fixtures now use relative dates (`new Date()`, `now() + interval '30 days'`),
matching the pattern already used by phase3b/3c/4/5 fixtures. Both suites pass.

### F-02 🔴 Unauthenticated OTP lockout via `check-otp-rate-limit` precheck spam

`supabase/functions/check-otp-rate-limit` needs only the public anon key (no
user JWT, no captcha verification), and every precheck recorded a
`sms_rate_events` row with `blocked=false` that **counted** toward the
per-phone caps (3/15 min, 8/24 h) and the global daily SMS budget — even
though no SMS was sent. Any caller could, with 3–8 requests, lock a victim's
phone number out of SMS sign-in/registration for up to 24 h, or burn the
150/day new-registration budget (150 calls) with zero SMS cost to themselves.

**Fix:** `precheck_pending` rows no longer count toward per-phone or
daily-bucket caps in `getSmsUsageCounts` (`supabase/functions/_shared/http.ts`);
they still count toward per-IP abuse limits. A precheck claimed by the signed
send-sms webhook is rewritten to `dispatched` *before* counts are read, so
real sends still count exactly once. Mirrored in the phase-2 test fake repo;
the SMS tests were rewritten to simulate real sends as precheck+dispatch
pairs, plus a new regression step (5 prechecks, then a successful dispatch).

Residual risk (accepted, documented): the endpoint can still insert
unmetered `precheck_pending` rows (DB bloat) — recommend a periodic cleanup
of stale pending rows and/or a Turnstile check in front of precheck. Direct
GoTrue OTP abuse remains governed by Supabase Auth limits + Turnstile captcha
(`[auth.captcha]` is still commented out in `supabase/config.toml` — verify it
is enabled in the hosted dashboard).

### F-03 🟠 `apps/api` backend catalogue drift vs the live app

The in-development Express backend's seeds/catalogue had silently diverged
from the live frontend/Supabase values, while comments falsely claimed they
"mirror" the frontend:

| Value | Live app (frontend + Supabase) | `apps/api` before fix |
| --- | --- | --- |
| Monthly price | **9999 ngwee (K99.99)** | 9900 (K99.00) |
| Trial duration | **14 days** | 30 days |
| Expiry warning | **7 days** | 5 days |
| Grace period | **0 days** | 3 days |

`packages/shared/src/plan-catalog.ts` even cited a guard test
(`apps/api/test/plans.test.ts`) that does not exist. Nothing in `apps/api/src`
consumes these values at runtime yet, so impact was latent — but a cutover
would have charged K99.00 and granted 30-day trials/3-day grace contrary to
the advertised product.

**Fix:** new migration `0009_align_plan_and_trial_with_live_app` (up/down)
updates the seeds; `PLAN_CATALOG`/`SYSTEM_CONFIG_DEFAULTS` updated to the live
values; stale comment corrected; a real guard test added in
`src/config/plans.test.ts` cross-checks prices/durations/defaults against
`@countup/shared`; api migration/schema/live tests updated (8 → 9 migrations).

### F-04 🟡 `send-auth-email` failed open when its rate-limit ledger errored

Count queries ignored errors (`count` null → treated as 0 → unlimited), and a
failed `auth_email_sends` insert was only logged before sending anyway.
**Fix:** fail closed with 500 on any ledger read/write error — consistent
with the SMS ledger's fail-safe philosophy elsewhere in the codebase.

### F-05 🟢 `window.open(url, '_blank')` without `noopener`

`CreditBookScreen` (WhatsApp reminder) and `ReportsScreen` (share summary)
opened new tabs without `noopener,noreferrer` (inconsistent with
`AdminScreen`/`SupportPage`, which already set `rel="noreferrer"`). Modern
browsers imply noopener for `_blank`, so this was hardening, not an exploit.
Fixed both call sites.

---

## Report-only findings (not changed — need a product/owner decision)

### F-06 🟡 Frontend `tsconfig.json` has no `strict` mode

`apps/api` and `packages/shared` are `strict + noUncheckedIndexedAccess`;
the frontend is not. Running `tsc --strict --noUncheckedIndexedAccess`
produces **303 errors** (~30 in non-test code). Spot-checked hotspots are
runtime-safe today (length-guarded indexing in `Header`/`ReportsScreen`/
`TrendChart`, kind-narrowed union in `shopWriteRpc.ts:457`, constant
`SUBSCRIPTION_PLANS.monthly` in `PlanScreen`), but the compiler can't prove
it. Recommend enabling `strict` incrementally (start with
`noUncheckedIndexedAccess` in a dedicated PR) — too large/risky to fold into
a debug pass.

### F-07 🟡 Edge functions are never type-checked in CI

`supabase/functions/**` is excluded from every tsconfig; CI lints them but
never type-checks (no Deno step). All 19 functions + `_shared` do bundle
cleanly with esbuild, and the shared domain logic is well covered by
frontend/PGlite tests via fakes — but the Deno-only glue (`http.ts`, `sms.ts`,
each `index.ts`) could rot silently. Recommend a CI job running
`deno check` (or at minimum the esbuild bundle smoke test).

### F-08 🟡 Dependency / toolchain pinning

- `npm audit`: 5 advisories, all **dev-only** — `@vitest/mocker` + `tinypool`
  (2 critical RCE-via-prototype-pollution, via `vitest@3`), `parse5` (high,
  via `jsdom`). Fixes require breaking upgrades (`vitest@5`, `jsdom@31`);
  test-only code paths lower the urgency, but upgrade soon.
- No `package-lock.json` is committed (`bun.lock` is canonical). The
  `checks.yml`/`deploy-pages.yml` npm paths therefore install **unpinned**
  versions (with a warning), while other workflows use `bun install
  --frozen-lockfile`. `generate-lockfile.yml` exists for this — run it, or
  make `bun.lock` the only install path in CI.
- `@capacitor/cli@^9.2.0` requires Node ≥ 24; CI/README pin Node 22
  (`EBADENGINE` warning on install). Harmless for web builds, breaks
  `cap:*` flows on Node 22.
- Actions are pinned to major tags only (`actions/checkout@v4`,
  `oven-sh/setup-bun@v2` with `bun-version: latest`) — reproducibility risk.

### F-09 🟡 Two deployment paths still live

`deploy-pages.yml` still publishes the GitHub Pages stopgap build on every
push to `main` (with `contents: write`), although the README/workflow
comments say Cloudflare is production and the Pages workflow should be
removed once Cloudflare serves the current build. Confirm which is canonical
and delete the other. (Both builds themselves are verified in `checks.yml`.)

### F-10 🟢 Minor items

- **`send-auth-email` account enumeration:** `signin` for an unknown email
  returns an explicit 404 ("No CountUp account uses this email") while
  `recovery` correctly pretends success. Align `signin` with `recovery`.
- **Rate-limit check-then-act races** in `send-auth-email` (count → generate →
  insert) and send-then-record in `send-lifecycle-emails` (concurrent cron
  runs could double-send; 23505 is handled after the send). Low likelihood;
  cron secret compare is also non-constant-time.
- **`send-lifecycle-emails` loads all shops into memory** despite batched
  fetching — fine today, will need streaming at scale.
- **`src/data/database.types.ts` `ShopRow` is missing** the `business_type*`
  columns added Dec 18/20. Harmless (business type has its own fetch path in
  `src/services/businessType.ts`), but the hand-maintained types will keep
  drifting — regenerate or document.
- **Legacy naming:** `cleanForFirestore` (`src/utils/sync.ts`) and "mock
  Firebase" test titles survive from the pre-Supabase era. Cosmetic only;
  no Firebase code remains (CSP test asserts this).
- **Root `server.ts`** (local preview server) leaks `X-Powered-By: Express`
  and serves no security headers — acceptable for local dev, worth
  `app.disable('x-powered-by')` if ever exposed beyond localhost.
- **Bundle size:** main chunk 569 kB (145 kB gzip), vendor 308 kB — under the
  configured 1200 kB warning limit, but the app code itself dominates.
  Code-splitting heavy screens (Admin, Reports) would help first paint on
  low-end phones.
- **`ShopContext.tsx` (3,045 lines)** and **ShopContext.test.tsx (2,775)**
  are the largest frontend files — the sync-queue/context logic is the
  highest-risk area for future regressions and the hardest to review.

## Verified clean (no action)

- No secrets in the repo; service-role key guarded client-side
  (`src/supabase/client.ts` throws if the anon key looks like a service key);
  `.gitignore` covers `.env*`, `dist/`, `android/`.
- No `dangerouslySetInnerHTML`/`eval`; the one user-controlled `href`
  (payment screenshot) is validated as a `data:image/…;base64` URL in both
  the edge domain (`shared/subscriptionPaymentDomain.ts`) **and** the SQL RPC.
- All 59 `SECURITY DEFINER` functions set `search_path=''`; RLS audit tests
  pass; the only `USING (true)` policy is the read-only plan catalogue for
  `authenticated`.
- Webhook endpoints that skip JWT (`send-sms-hook`, `send-lifecycle-emails`)
  verify signatures/secrets inside the function. CORS never reflects `*`.
- Offline service worker hash-verifies its precache and bypasses all
  API/auth paths. CSP `_headers` + meta are generated from one source.
- i18n completeness is type-enforced (`Record<Language, …>`);
  money is integer ngwee end-to-end with SQL CHECK constraints.

## After-fix verification (2026-12-29)

```
npm run typecheck && npm run typecheck:shared && npm run typecheck:api   ✅
npm run lint && npm run format:check                                      ✅
npm test                    → 43 files, 303 passed                      ✅
npm run test:db             → 15 files, 139 passed                      ✅
build / build:cloudflare / build:workers / api:build                    ✅
```
