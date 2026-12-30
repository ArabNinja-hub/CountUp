// Core handler for send-auth-email.
//
// Security rules (account takeover fix):
// - This function NEVER creates an account on its own and NEVER accepts a
//   password from the request body. A caller cannot choose the password for an
//   email they do not control.
// - Every request (signup, signin and recovery) is CAPTCHA protected. This
//   function is the only Turnstile verifier for those requests: the app does
//   not also call Supabase Auth with the same single-use token. Without a
//   valid token nothing is sent or created. If the secret is missing, the
//   function fails closed.
// - Check order: CAPTCHA first, then the rate limit, then the account lookup.
//   A request with no or bad CAPTCHA is not counted and cannot use up a shop
//   owner's rate-limit budget.
// - If a rate-limit count or the request record insert fails, the function
//   fails closed with 503 and sends nothing.
// - Sign-in and sign-up responses deliberately say whether an account exists
//   ("user_not_found" and "account_exists"). This is on purpose for friendly,
//   clear help to shopkeepers. Recovery still returns the same generic body.
// - When a signup account must be created here, it gets a random server-side
//   password. The owner sets their chosen password only after they verify the
//   code from their own inbox (see completeEmailSignupPassword on the client).

const DEFAULT_FROM = 'CountUp <noreply@mycountup.com>';
const DEFAULT_APP_URL = 'https://mycountup.com/';
const DEFAULT_LOGO_URL = 'https://mycountup.com/brand/icon.png';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export type Purpose = 'signup' | 'signin' | 'recovery';

export interface AuthEmailResult {
  data?: unknown;
  error: { message?: string } | null;
  count?: number | null;
}

export interface AuthEmailQuery extends PromiseLike<AuthEmailResult> {
  eq(column: string, value: unknown): AuthEmailQuery;
  gte(column: string, value: unknown): AuthEmailQuery;
  lt(column: string, value: unknown): AuthEmailQuery;
}

export interface AuthEmailTable {
  select(columns: string, options?: { count?: string; head?: boolean }): AuthEmailQuery;
  insert(values: Record<string, unknown>): PromiseLike<{ error: { message?: string } | null }>;
  delete(): AuthEmailQuery;
}

export interface AuthEmailAdminClient {
  rpc(
    name: string,
    args: Record<string, unknown>
  ): PromiseLike<{ data: unknown; error: { message?: string } | null }>;
  auth: {
    admin: {
      generateLink(params: Record<string, unknown>): PromiseLike<{
        data: {
          properties?: { email_otp?: string; action_link?: string; hashed_token?: string };
        } | null;
        error: { message?: string } | null;
      }>;
    };
  };
  from(table: string): AuthEmailTable;
}

export interface SendAuthEmailEnv {
  resendApiKey: string;
  supabaseUrl: string;
  serviceRoleKey: string;
  turnstileSecretKey: string;
  allowedOrigin: string;
  appUrl?: string;
  fromEmail?: string;
  logoUrl?: string;
}

export interface SendAuthEmailDeps {
  env: SendAuthEmailEnv;
  createAdmin: (url: string, key: string) => AuthEmailAdminClient;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

function json(
  status: number,
  body: Record<string, unknown>,
  headers: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

function resolveCors(
  req: Request,
  allowedOriginEnv: string
): { allowed: boolean; headers: Record<string, string> } {
  const configured = allowedOriginEnv
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  const baseHeaders: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json; charset=utf-8',
  };
  const origin = req.headers.get('origin');
  if (!origin) return { allowed: true, headers: baseHeaders };
  if (configured.includes(origin)) {
    return { allowed: true, headers: { ...baseHeaders, 'Access-Control-Allow-Origin': origin } };
  }
  return { allowed: false, headers: baseHeaders };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function buildEmailHtml(input: {
  heading: string;
  intro: string;
  code?: string;
  linkLabel?: string;
  linkUrl?: string;
  outro: string;
  appUrl: string;
  logoUrl: string;
}): string {
  const logoUrl = escapeHtml(input.logoUrl);
  const appUrl = escapeHtml(input.appUrl);
  const codeBlock = input.code
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0;"><tr><td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:18px 28px;color:#064e3b;font-size:30px;font-weight:bold;letter-spacing:6px;font-family:Courier,monospace;">${escapeHtml(input.code)}</td></tr></table>`
    : '';
  const linkBlock =
    input.linkUrl && input.linkLabel
      ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0;"><tr><td style="background:#047857;border-radius:10px;"><a href="${escapeHtml(input.linkUrl)}" style="display:inline-block;padding:14px 24px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;">${escapeHtml(input.linkLabel)}</a></td></tr></table>`
      : '';
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f1f5f9;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #d1fae5;">
<tr><td style="background:#064e3b;padding:24px 28px;">
<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
<td style="padding-right:12px;"><img src="${logoUrl}" width="44" height="44" alt="CountUp" style="display:block;border-radius:10px;border:0;"></td>
<td style="color:#ffffff;font-size:22px;font-weight:bold;">CountUp</td>
</tr></table>
<p style="margin:10px 0 0;color:#a7f3d0;font-size:13px;">One clear view of your sales, stock and credit.</p>
</td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 12px;color:#0f172a;font-size:20px;">${escapeHtml(input.heading)}</h1>
<p style="margin:0 0 14px;color:#334155;font-size:15px;line-height:1.6;">${escapeHtml(input.intro)}</p>
${codeBlock}
${linkBlock}
<p style="margin:0;color:#64748b;font-size:13px;line-height:1.6;">${escapeHtml(input.outro)}</p>
</td></tr>
<tr><td style="background:#f8fafc;padding:18px 28px;border-top:1px solid #e2e8f0;">
<p style="margin:0 0 6px;color:#64748b;font-size:12px;line-height:1.6;">CountUp keeps your shop book safe and ready when you need it.</p>
<p style="margin:0;color:#64748b;font-size:12px;"><a href="${appUrl}privacy" style="color:#047857;text-decoration:underline;">Privacy</a> &middot; <a href="${appUrl}terms" style="color:#047857;text-decoration:underline;">Terms</a> &middot; <a href="${appUrl}" style="color:#047857;text-decoration:underline;">${appUrl}</a></p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

async function sendWithResend(
  fetchImpl: typeof fetch,
  apiKey: string,
  from: string,
  to: string,
  subject: string,
  html: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    return { ok: false, error: `Resend ${res.status}: ${text.slice(0, 300)}` };
  }
  return { ok: true };
}

async function verifyTurnstile(
  fetchImpl: typeof fetch,
  secret: string,
  token: string,
  remoteIp: string
): Promise<boolean> {
  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', token);
    if (remoteIp) form.set('remoteip', remoteIp);
    const res = await fetchImpl(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    if (!res.ok) return false;
    const parsed = (await res.json()) as { success?: unknown };
    return parsed.success === true;
  } catch {
    return false;
  }
}

export function createSendAuthEmailHandler(deps: SendAuthEmailDeps) {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const now = deps.now ?? (() => Date.now());

  const appUrl = (() => {
    const configured = deps.env.appUrl?.trim() || DEFAULT_APP_URL;
    return configured.endsWith('/') ? configured : `${configured}/`;
  })();
  const fromEmail = deps.env.fromEmail?.trim() || DEFAULT_FROM;
  const logoUrl = deps.env.logoUrl?.trim() || DEFAULT_LOGO_URL;

  return async (req: Request): Promise<Response> => {
    const { env } = deps;
    const cors = resolveCors(req, env.allowedOrigin);
    if (!cors.allowed) {
      return json(
        403,
        { error: 'Origin is not permitted.', code: 'forbidden_origin' },
        cors.headers
      );
    }
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors.headers });
    }
    if (req.method !== 'POST') {
      return json(405, { error: 'Method not allowed.', code: 'method_not_allowed' }, cors.headers);
    }

    let body: Record<string, unknown>;
    try {
      const parsed: unknown = await req.json();
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
        throw new Error('bad');
      body = parsed as Record<string, unknown>;
    } catch {
      return json(400, { error: 'Invalid request.', code: 'invalid_json' }, cors.headers);
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const purpose = body.purpose;
    if (!EMAIL_PATTERN.test(email)) {
      return json(
        400,
        { error: 'Enter a valid email address.', code: 'invalid_email' },
        cors.headers
      );
    }
    if (purpose !== 'signup' && purpose !== 'signin' && purpose !== 'recovery') {
      return json(400, { error: 'Invalid email type.', code: 'invalid_purpose' }, cors.headers);
    }
    const emailPurpose: Purpose = purpose;
    // body.password is intentionally ignored. The owner's chosen password is
    // never sent to this function and is saved only after code verification.
    const captchaToken = typeof body.captchaToken === 'string' ? body.captchaToken.trim() : '';

    if (!env.resendApiKey || !env.supabaseUrl || !env.serviceRoleKey) {
      return json(
        500,
        { error: 'Email sender is not configured.', code: 'not_configured' },
        cors.headers
      );
    }

    const admin = deps.createAdmin(env.supabaseUrl, env.serviceRoleKey);

    const nowMs = now();
    const since10m = new Date(nowMs - 10 * 60_000).toISOString();
    const since24h = new Date(nowMs - 24 * 60 * 60_000).toISOString();
    const since1h = new Date(nowMs - 60 * 60_000).toISOString();

    // On hosted Supabase Edge Functions the platform sets cf-connecting-ip
    // from the Cloudflare edge connection, and Cloudflare overwrites any value
    // sent by the caller. Do not fall back to x-forwarded-for or x-real-ip:
    // callers can supply those headers. If cf-connecting-ip is missing (for
    // example local dev), treat the IP as unknown and skip only the IP limit.
    const rawIp = req.headers.get('cf-connecting-ip') ?? '';
    const ipHash = rawIp.trim()
      ? await sha256Hex(`countup-auth-email:${rawIp.trim()}`).catch(() => null)
      : null;

    // CAPTCHA first: check it before reading or writing rate-limit state, so
    // failed CAPTCHA requests do not count and cannot lock a shop owner out.
    if (!env.turnstileSecretKey) {
      console.error('send-auth-email: TURNSTILE_SECRET_KEY is not set');
      return json(
        503,
        {
          error: 'We could not complete the security check right now. Try again in a minute.',
          code: 'captcha_not_configured',
        },
        cors.headers
      );
    }
    if (!captchaToken) {
      return json(
        400,
        { error: 'Complete the security check, then try again.', code: 'captcha_required' },
        cors.headers
      );
    }
    const captchaOk = await verifyTurnstile(
      fetchImpl,
      env.turnstileSecretKey,
      captchaToken,
      rawIp.trim()
    );
    if (!captchaOk) {
      return json(
        403,
        {
          error: 'The security check failed. Complete it again, then try again.',
          code: 'captcha_failed',
        },
        cors.headers
      );
    }

    // CAPTCHA is valid. Now check the rate limit and record this request before
    // the account lookup. If the database cannot count or record the request,
    // fail closed and send nothing.
    const rateLimitUnavailable = () =>
      json(
        503,
        {
          error: 'We could not check email request limits right now. Try again in a minute.',
          code: 'rate_limit_unavailable',
        },
        cors.headers
      );

    const { count: emailBurst, error: emailBurstError } = await admin
      .from('auth_email_sends')
      .select('id', { count: 'exact', head: true })
      .eq('email', email)
      .gte('created_at', since10m);
    if (emailBurstError) {
      console.error('auth_email_sends burst count failed', emailBurstError.message);
      return rateLimitUnavailable();
    }
    const { count: emailDaily, error: emailDailyError } = await admin
      .from('auth_email_sends')
      .select('id', { count: 'exact', head: true })
      .eq('email', email)
      .gte('created_at', since24h);
    if (emailDailyError) {
      console.error('auth_email_sends daily count failed', emailDailyError.message);
      return rateLimitUnavailable();
    }
    let ipHourly = 0;
    if (ipHash) {
      const { count: ipHourlyCount, error: ipHourlyError } = await admin
        .from('auth_email_sends')
        .select('id', { count: 'exact', head: true })
        .eq('ip_hash', ipHash)
        .gte('created_at', since1h);
      if (ipHourlyError) {
        console.error('auth_email_sends ip count failed', ipHourlyError.message);
        return rateLimitUnavailable();
      }
      ipHourly = ipHourlyCount ?? 0;
    }

    if ((emailBurst ?? 0) >= 5 || (emailDaily ?? 0) >= 15 || ipHourly >= 30) {
      return json(
        429,
        {
          error: 'Too many email codes were requested. Wait a few minutes, then try again.',
          code: 'rate_limited',
        },
        cors.headers
      );
    }

    const { error: recordError } = await admin.from('auth_email_sends').insert({
      email,
      purpose: emailPurpose,
      ip_hash: ipHash,
    });
    if (recordError) {
      console.error('auth_email_sends insert failed', recordError.message);
      return rateLimitUnavailable();
    }

    const { data: userStateData, error: stateError } = await admin.rpc('auth_email_user_state', {
      p_email: email,
    });
    if (stateError) {
      console.error('auth_email_user_state failed', stateError.message);
      return json(
        500,
        {
          error: 'We could not send the email right now. Try again in a minute.',
          code: 'lookup_failed',
        },
        cors.headers
      );
    }
    const userState =
      userStateData === 'confirmed' || userStateData === 'unconfirmed' ? userStateData : 'none';
    const needsNewAccount = userState === 'none';

    if (emailPurpose === 'recovery' && needsNewAccount) {
      // Return the same body as a recovery request for a known account so the
      // response cannot reveal whether an account exists.
      return json(200, { ok: true, sent: true }, cors.headers);
    }
    // Deliberate friendly messages: sign-in and sign-up say whether an account
    // exists. Recovery above stays generic to prevent account enumeration.
    if (needsNewAccount && emailPurpose === 'signin') {
      return json(
        404,
        {
          error: 'No CountUp account uses this email. Create an account first.',
          code: 'user_not_found',
        },
        cors.headers
      );
    }
    if (emailPurpose === 'signup' && userState === 'confirmed') {
      return json(
        409,
        {
          error: 'An account already uses this email. Sign in instead, or reset your password.',
          code: 'account_exists',
        },
        cors.headers
      );
    }

    // Unconfirmed users get a signup confirmation code so verifying it opens a
    // session. A magic link would clear the password in Supabase. The password
    // here is random and unknown to the caller; the owner sets their chosen
    // password after they verify the code in their inbox.
    const linkType =
      emailPurpose === 'recovery'
        ? 'recovery'
        : emailPurpose === 'signup'
          ? 'signup'
          : userState === 'confirmed'
            ? 'magiclink'
            : 'signup';
    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink(
      linkType === 'signup'
        ? {
            type: 'signup',
            email,
            password: `${crypto.randomUUID()}Aa1!`,
            options: { redirectTo: appUrl },
          }
        : { type: linkType, email, options: { redirectTo: appUrl } }
    );
    if (linkError || !linkData) {
      console.error('generateLink failed', linkError?.message ?? 'no data');
      return json(
        500,
        {
          error: 'We could not create your email code right now. Try again in a minute.',
          code: 'code_failed',
        },
        cors.headers
      );
    }

    const code = linkData.properties?.email_otp ?? '';
    const actionLink = linkData.properties?.action_link ?? '';
    const hashedToken = linkData.properties?.hashed_token ?? '';
    let subject: string;
    let html: string;

    if (emailPurpose === 'recovery') {
      // Send the button to the app itself with the token hash. Supabase only
      // checks the token when the app calls verifyOtp(type: 'recovery'), so an
      // email scanner that opens the page does not use up the one-time link.
      const recoveryUrl = hashedToken
        ? `${appUrl}?token_hash=${encodeURIComponent(hashedToken)}&type=recovery`
        : actionLink;
      if (!recoveryUrl) {
        return json(
          500,
          {
            error: 'We could not create your reset link right now. Try again in a minute.',
            code: 'code_failed',
          },
          cors.headers
        );
      }
      subject = 'Reset your CountUp password';
      html = buildEmailHtml({
        heading: 'Reset your CountUp password',
        intro:
          'Open the button below to choose a new CountUp password. This link works once and ends in 1 hour.',
        linkLabel: 'Choose a new password',
        linkUrl: recoveryUrl,
        outro:
          'If the button does not work, copy this link into your browser: ' +
          recoveryUrl +
          ' - If you did not ask for this, you can ignore this email.',
        appUrl,
        logoUrl,
      });
    } else if (emailPurpose === 'signup') {
      subject = 'Confirm your email for CountUp';
      html = buildEmailHtml({
        heading: 'Confirm your email address',
        intro:
          'Welcome to CountUp. Enter this 6-digit code on the CountUp sign-up screen to confirm your email address.',
        code,
        outro:
          'This code works once and ends in 1 hour. If you did not create a CountUp account, you can ignore this email.',
        appUrl,
        logoUrl,
      });
    } else {
      subject = 'Your CountUp sign-in code';
      html = buildEmailHtml({
        heading: 'Your CountUp sign-in code',
        intro: 'Enter this 6-digit code on the CountUp sign-in screen.',
        code,
        outro:
          'This code works once and ends in 1 hour. If you did not ask for this code, you can ignore this email.',
        appUrl,
        logoUrl,
      });
    }

    const sent = await sendWithResend(fetchImpl, env.resendApiKey, fromEmail, email, subject, html);
    if (!sent.ok) {
      console.error('send-auth-email Resend failed', 'error' in sent ? sent.error : 'unknown');
      return json(
        502,
        {
          error: 'We could not send the email right now. Try again in a minute.',
          code: 'email_send_failed',
        },
        cors.headers
      );
    }

    if (Math.random() < 0.05) {
      await admin
        .from('auth_email_sends')
        .delete()
        .lt('created_at', new Date(nowMs - 48 * 60 * 60_000).toISOString());
    }

    return json(200, { ok: true, sent: true }, cors.headers);
  };
}
