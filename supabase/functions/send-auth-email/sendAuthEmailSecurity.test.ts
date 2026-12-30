import { describe, it, expect, vi } from 'vitest';
import {
  createSendAuthEmailHandler,
  type AuthEmailAdminClient,
  type AuthEmailQuery,
  type AuthEmailResult,
  type SendAuthEmailEnv,
} from './core.ts';

interface SendRow {
  email: string;
  purpose: string;
  ip_hash: string | null;
  created_at: string;
}

interface HarnessOptions {
  userState?: 'confirmed' | 'unconfirmed' | 'none';
  rows?: SendRow[];
  turnstileSuccess?: boolean;
  env?: Partial<SendAuthEmailEnv>;
  generateLinkFails?: boolean;
  countErrorOnCall?: number;
  insertFails?: boolean;
}

function createHarness(options: HarnessOptions = {}) {
  const events: string[] = [];
  const rows: SendRow[] = [...(options.rows ?? [])];
  const state = options.userState ?? 'confirmed';
  const generatedLinks: Record<string, unknown>[] = [];
  const resendBodies: Record<string, unknown>[] = [];
  const deletedBefore: string[] = [];
  const now = Date.parse('2026-12-29T12:00:00.000Z');
  let countCalls = 0;

  const env: SendAuthEmailEnv = {
    resendApiKey: 'resend-key',
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'service-role-key',
    turnstileSecretKey: 'turnstile-secret',
    allowedOrigin: 'https://mycountup.com',
    ...options.env,
  };

  function queryFor(table: string): AuthEmailQuery {
    const filters: Record<string, unknown> = {};
    let gteValue: unknown;
    let ltValue: unknown;
    let operation: 'select' | 'delete' = 'select';

    const run = async (): Promise<AuthEmailResult> => {
      if (table !== 'auth_email_sends') return { data: null, error: null, count: 0 };
      if (operation === 'delete') {
        if (typeof ltValue === 'string') deletedBefore.push(ltValue);
        return { data: null, error: null, count: 0 };
      }
      countCalls += 1;
      events.push('count');
      if (options.countErrorOnCall === countCalls) {
        return { data: null, error: { message: 'database unavailable' }, count: null };
      }
      const matched = rows.filter((row) => {
        if (typeof filters.email === 'string' && row.email !== filters.email) return false;
        if (typeof filters.ip_hash === 'string' && row.ip_hash !== filters.ip_hash) return false;
        if (typeof gteValue === 'string' && row.created_at < gteValue) return false;
        return true;
      });
      return { data: null, error: null, count: matched.length };
    };

    const builder: AuthEmailQuery = {
      eq(column, value) {
        filters[column] = value;
        return builder;
      },
      gte(_column, value) {
        gteValue = value;
        return builder;
      },
      lt(_column, value) {
        ltValue = value;
        return builder;
      },
      then(onFulfilled, onRejected) {
        return run().then(onFulfilled, onRejected);
      },
    };

    return Object.assign(builder, {
      delete() {
        operation = 'delete';
        return builder;
      },
    }) as AuthEmailQuery;
  }

  const admin: AuthEmailAdminClient = {
    rpc(name, args) {
      events.push(`lookup:${name}`);
      expect(args.p_email).toBeTypeOf('string');
      return Promise.resolve({ data: state, error: null });
    },
    auth: {
      admin: {
        generateLink(params) {
          events.push('generateLink');
          generatedLinks.push(params);
          if (options.generateLinkFails) {
            return Promise.resolve({ data: null, error: { message: 'link failed' } });
          }
          return Promise.resolve({
            data: {
              properties: {
                email_otp: '123456',
                action_link: 'https://example.supabase.co/reset?token=abc',
                hashed_token: 'hashed-token-123',
              },
            },
            error: null,
          });
        },
      },
    },
    from(table) {
      const base = queryFor(table);
      if (table === 'auth_email_sends') {
        return {
          select(_columns, _selectOptions) {
            return base;
          },
          insert(values) {
            events.push('insert');
            if (options.insertFails) {
              return Promise.resolve({ error: { message: 'insert failed' } });
            }
            rows.push({
              email: String(values.email),
              purpose: String(values.purpose),
              ip_hash: typeof values.ip_hash === 'string' ? values.ip_hash : null,
              created_at: new Date(now).toISOString(),
            });
            return Promise.resolve({ error: null });
          },
          delete() {
            return {
              ...base,
              lt(_column: string, value: unknown) {
                deletedBefore.push(String(value));
                return base;
              },
            } as AuthEmailQuery;
          },
        };
      }
      return {
        select: () => base,
        insert: () => Promise.resolve({ error: null }),
        delete: () => base,
      };
    },
  };

  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('siteverify')) {
      events.push('turnstile');
      const token = new URLSearchParams(String(init?.body ?? '')).get('response') ?? '';
      const success = token !== 'bad-token' && (options.turnstileSuccess ?? true);
      return new Response(JSON.stringify({ success }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.includes('api.resend.com')) {
      events.push('resend');
      resendBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
      return new Response(JSON.stringify({ id: 'email-1' }), { status: 200 });
    }
    throw new Error(`Unexpected fetch ${url}`);
  });

  const handler = createSendAuthEmailHandler({
    env,
    createAdmin: () => admin,
    fetchImpl: fetchImpl as unknown as typeof fetch,
    now: () => now,
  });

  return { handler, env, events, rows, generatedLinks, resendBodies, deletedBefore, fetchImpl };
}

function post(body: Record<string, unknown>): Request {
  return new Request('https://example.supabase.co/functions/v1/send-auth-email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'cf-connecting-ip': '196.46.214.10',
    },
    body: JSON.stringify(body),
  });
}

describe('send-auth-email security', () => {
  it('checks CAPTCHA, then counts and records, then looks up the account, and ignores a caller password', async () => {
    const h = createHarness({ userState: 'none' });
    const res = await h.handler(
      post({
        email: 'owner@shop.co.zm',
        purpose: 'signup',
        captchaToken: 'good-token',
        password: 'attacker-chosen-password',
      })
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, sent: true });

    const captchaAt = h.events.indexOf('turnstile');
    const countAt = h.events.indexOf('count');
    const insertAt = h.events.indexOf('insert');
    const lookupAt = h.events.findIndex((e) => e.startsWith('lookup:'));
    expect(captchaAt).toBeGreaterThanOrEqual(0);
    expect(countAt).toBeGreaterThan(captchaAt);
    expect(insertAt).toBeGreaterThan(countAt);
    expect(lookupAt).toBeGreaterThan(insertAt);

    expect(h.generatedLinks).toHaveLength(1);
    const link = h.generatedLinks[0]!;
    expect(link.type).toBe('signup');
    expect(link.password).not.toBe('attacker-chosen-password');
    expect(String(link.password)).toMatch(/^[0-9a-f-]{36}Aa1!$/i);
  });

  it('does no count, insert, lookup or mail when the CAPTCHA token is missing or rejected', async () => {
    for (const [body, status, code] of [
      [{ email: 'owner@shop.co.zm', purpose: 'signin' }, 400, 'captcha_required'],
      [
        { email: 'owner@shop.co.zm', purpose: 'signin', captchaToken: 'bad-token' },
        403,
        'captcha_failed',
      ],
      [
        { email: 'owner@shop.co.zm', purpose: 'recovery', captchaToken: 'bad-token' },
        403,
        'captcha_failed',
      ],
    ] as const) {
      const h = createHarness({ userState: 'confirmed', turnstileSuccess: false });
      const res = await h.handler(post({ ...body }));
      expect(res.status).toBe(status);
      expect((await res.json()) as { code: string }).toMatchObject({ code });
      expect(h.events).not.toContain('count');
      expect(h.events).not.toContain('insert');
      expect(h.events.some((e) => e.startsWith('lookup:'))).toBe(false);
      expect(h.events).not.toContain('resend');
      expect(h.rows).toHaveLength(0);
    }
  });

  it('does not let failed CAPTCHA requests use up the limit or block a later good request', async () => {
    const h = createHarness({ userState: 'confirmed' });
    for (let i = 0; i < 7; i += 1) {
      const res = await h.handler(
        post({ email: 'owner@shop.co.zm', purpose: 'signin', captchaToken: 'bad-token' })
      );
      expect(res.status).toBe(403);
    }
    expect(h.rows).toHaveLength(0);
    expect(h.events).not.toContain('insert');

    const good = await h.handler(
      post({ email: 'owner@shop.co.zm', purpose: 'signin', captchaToken: 'good-token' })
    );
    expect(good.status).toBe(200);
    expect(await good.json()).toEqual({ ok: true, sent: true });
    expect(h.rows).toHaveLength(1);
    expect(h.events).toContain('resend');
  });

  it('records a valid request after the CAPTCHA check and returns 429 when counts are over the limit', async () => {
    const recent = '2026-12-29T11:55:00.000Z';
    const h = createHarness({
      userState: 'confirmed',
      rows: Array.from({ length: 5 }, () => ({
        email: 'owner@shop.co.zm',
        purpose: 'signin',
        ip_hash: null,
        created_at: recent,
      })),
    });
    const res = await h.handler(
      post({ email: 'owner@shop.co.zm', purpose: 'signin', captchaToken: 'good-token' })
    );
    expect(res.status).toBe(429);
    expect((await res.json()) as { code: string }).toMatchObject({ code: 'rate_limited' });
    expect(h.events).toContain('turnstile');
    expect(h.events).toContain('count');
    expect(h.events).not.toContain('insert');
    expect(h.events.some((e) => e.startsWith('lookup:'))).toBe(false);
    expect(h.events).not.toContain('resend');
    expect(h.rows).toHaveLength(5);
  });

  it('returns 503 and sends nothing when any rate-limit count query returns an error', async () => {
    for (const call of [1, 2, 3]) {
      const h = createHarness({ userState: 'confirmed', countErrorOnCall: call });
      const res = await h.handler(
        post({ email: 'owner@shop.co.zm', purpose: 'signin', captchaToken: 'good-token' })
      );
      expect(res.status).toBe(503);
      expect((await res.json()) as { code: string }).toMatchObject({
        code: 'rate_limit_unavailable',
      });
      expect(h.events).not.toContain('insert');
      expect(h.events.some((e) => e.startsWith('lookup:'))).toBe(false);
      expect(h.events).not.toContain('resend');
      expect(h.rows).toHaveLength(0);
    }
  });

  it('returns 503 and sends nothing when the request record insert returns an error', async () => {
    const h = createHarness({ userState: 'confirmed', insertFails: true });
    const res = await h.handler(
      post({ email: 'owner@shop.co.zm', purpose: 'signin', captchaToken: 'good-token' })
    );
    expect(res.status).toBe(503);
    expect((await res.json()) as { code: string }).toMatchObject({
      code: 'rate_limit_unavailable',
    });
    expect(h.events).toContain('insert');
    expect(h.events.some((e) => e.startsWith('lookup:'))).toBe(false);
    expect(h.events).not.toContain('resend');
    expect(h.rows).toHaveLength(0);
  });

  it('returns the same 200 body for recovery on known and unknown emails and sends no mail for unknown', async () => {
    const known = createHarness({ userState: 'confirmed' });
    const unknown = createHarness({ userState: 'none' });

    const knownRes = await known.handler(
      post({ email: 'owner@shop.co.zm', purpose: 'recovery', captchaToken: 'good-token' })
    );
    const unknownRes = await unknown.handler(
      post({ email: 'nobody@shop.co.zm', purpose: 'recovery', captchaToken: 'good-token' })
    );

    expect(knownRes.status).toBe(200);
    expect(unknownRes.status).toBe(200);
    expect(await knownRes.json()).toEqual({ ok: true, sent: true });
    expect(await unknownRes.json()).toEqual({ ok: true, sent: true });
    expect(known.events).toContain('resend');
    expect(unknown.events).not.toContain('resend');
    expect(unknown.generatedLinks).toHaveLength(0);
  });

  it('fails closed when the Turnstile secret is missing', async () => {
    const h = createHarness({ userState: 'confirmed', env: { turnstileSecretKey: '' } });
    const res = await h.handler(
      post({ email: 'owner@shop.co.zm', purpose: 'signin', captchaToken: 'good-token' })
    );
    expect(res.status).toBe(503);
    expect((await res.json()) as { code: string }).toMatchObject({
      code: 'captcha_not_configured',
    });
    expect(h.events).not.toContain('count');
    expect(h.events).not.toContain('insert');
    expect(h.events.some((e) => e.startsWith('lookup:'))).toBe(false);
    expect(h.events).not.toContain('resend');
    expect(h.events).not.toContain('turnstile');
  });

  it('uses live defaults for APP_URL, EMAIL_FROM and EMAIL_LOGO_URL', async () => {
    const h = createHarness({ userState: 'confirmed' });
    const res = await h.handler(
      post({ email: 'owner@shop.co.zm', purpose: 'signin', captchaToken: 'good-token' })
    );
    expect(res.status).toBe(200);
    expect(h.generatedLinks[0]).toMatchObject({
      options: { redirectTo: 'https://mycountup.com/' },
    });
    const mail = h.resendBodies[0]!;
    expect(mail.from).toBe('CountUp <noreply@mycountup.com>');
    expect(String(mail.html)).toContain('https://mycountup.com/brand/icon.png');
    expect(String(mail.html)).toContain('https://mycountup.com/privacy');
    expect(String(mail.html)).toContain('https://mycountup.com/terms');
  });

  it('uses APP_URL, EMAIL_FROM and EMAIL_LOGO_URL overrides from env', async () => {
    const h = createHarness({
      userState: 'confirmed',
      env: {
        appUrl: 'https://countup-staging.pages.dev/',
        fromEmail: 'CountUp Staging <noreply@mycountup.com>',
        logoUrl: 'https://countup-staging.pages.dev/brand/icon.png',
      },
    });
    const res = await h.handler(
      post({ email: 'owner@shop.co.zm', purpose: 'signin', captchaToken: 'good-token' })
    );
    expect(res.status).toBe(200);
    expect(h.generatedLinks[0]).toMatchObject({
      options: { redirectTo: 'https://countup-staging.pages.dev/' },
    });
    const mail = h.resendBodies[0]!;
    expect(mail.from).toBe('CountUp Staging <noreply@mycountup.com>');
    expect(String(mail.html)).toContain('https://countup-staging.pages.dev/brand/icon.png');
    expect(String(mail.html)).toContain('https://countup-staging.pages.dev/privacy');
    expect(String(mail.html)).toContain('https://countup-staging.pages.dev/terms');
  });

  it('says no account exists for signin on an unknown email after the CAPTCHA check', async () => {
    const h = createHarness({ userState: 'none' });
    const res = await h.handler(
      post({ email: 'nobody@shop.co.zm', purpose: 'signin', captchaToken: 'good-token' })
    );
    expect(res.status).toBe(404);
    expect((await res.json()) as { code: string }).toMatchObject({ code: 'user_not_found' });
    expect(h.events).not.toContain('resend');
  });

  it('builds recovery links to the app with token_hash so mail scanners do not use them up', async () => {
    const h = createHarness({ userState: 'confirmed' });
    const res = await h.handler(
      post({ email: 'owner@shop.co.zm', purpose: 'recovery', captchaToken: 'good-token' })
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, sent: true });
    const html = String(h.resendBodies[0]!.html);
    expect(html).toContain('https://mycountup.com/?token_hash=hashed-token-123&amp;type=recovery');
    expect(html).not.toContain('https://example.supabase.co/reset?token=abc');
  });

  it('uses the signup link type for signin when a signup exists but is still unconfirmed', async () => {
    const h = createHarness({ userState: 'unconfirmed' });
    const res = await h.handler(
      post({ email: 'owner@shop.co.zm', purpose: 'signin', captchaToken: 'good-token' })
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, sent: true });
    expect(h.generatedLinks).toHaveLength(1);
    expect(h.generatedLinks[0]).toMatchObject({ type: 'signup', email: 'owner@shop.co.zm' });
    expect(h.generatedLinks[0]!.type).not.toBe('magiclink');
    expect(h.resendBodies).toHaveLength(1);
    expect(String(h.resendBodies[0]!.subject)).toBe('Your CountUp sign-in code');
  });
});
