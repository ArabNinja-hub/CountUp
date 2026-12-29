import { createClient } from 'npm:@supabase/supabase-js@2';

// Sends CountUp account emails through Resend instead of the Supabase mailer:
// - signup: 6-digit code to confirm a new account (and create it if needed)
// - signin: 6-digit code to sign in
// - recovery: password reset link
//
// The codes are real Supabase one-time codes from admin.generateLink, so the
// app still verifies them with supabase.auth.verifyOtp. Requests are rate
// limited per email and per IP in public.auth_email_sends.

const FROM = 'CountUp <noreply@mycountup.com>';
const APP_URL = 'https://mycountup.com/';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Purpose = 'signup' | 'signin' | 'recovery';

function json(
  status: number,
  body: Record<string, unknown>,
  headers: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

function resolveCors(req: Request): { allowed: boolean; headers: Record<string, string> } {
  const configured = (Deno.env.get('ALLOWED_ORIGIN') ?? '')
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
}): string {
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
<td style="padding-right:12px;"><img src="https://mycountup.com/brand/icon.png" width="44" height="44" alt="CountUp" style="display:block;border-radius:10px;border:0;"></td>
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
<p style="margin:0;color:#64748b;font-size:12px;"><a href="https://mycountup.com/privacy" style="color:#047857;text-decoration:underline;">Privacy</a> &middot; <a href="https://mycountup.com/terms" style="color:#047857;text-decoration:underline;">Terms</a> &middot; <a href="https://mycountup.com" style="color:#047857;text-decoration:underline;">mycountup.com</a></p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

async function sendWithResend(
  apiKey: string,
  to: string,
  subject: string,
  html: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: FROM, to: [to], subject, html }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    return { ok: false, error: `Resend ${res.status}: ${text.slice(0, 300)}` };
  }
  return { ok: true };
}

Deno.serve(async (req) => {
  const cors = resolveCors(req);
  if (!cors.allowed) {
    return json(403, { error: 'Origin is not permitted.', code: 'forbidden_origin' }, cors.headers);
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
  const password = typeof body.password === 'string' ? body.password : '';

  const resendKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!resendKey || !supabaseUrl || !serviceRoleKey) {
    return json(
      500,
      { error: 'Email sender is not configured.', code: 'not_configured' },
      cors.headers
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const nowMs = Date.now();
  const since10m = new Date(nowMs - 10 * 60_000).toISOString();
  const since24h = new Date(nowMs - 24 * 60 * 60_000).toISOString();
  const since1h = new Date(nowMs - 60 * 60_000).toISOString();

  const rawIp =
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0] ??
    req.headers.get('x-real-ip') ??
    '';
  const ipHash = rawIp.trim()
    ? await sha256Hex(`countup-auth-email:${rawIp.trim()}`).catch(() => null)
    : null;

  // Fail closed: if the rate-limit ledger cannot be read, do not send.
  // (Previously a query error yielded count=null -> treated as 0 -> unlimited sends.)
  const { count: emailBurst, error: burstError } = await admin
    .from('auth_email_sends')
    .select('id', { count: 'exact', head: true })
    .eq('email', email)
    .gte('created_at', since10m);
  const { count: emailDaily, error: dailyError } = await admin
    .from('auth_email_sends')
    .select('id', { count: 'exact', head: true })
    .eq('email', email)
    .gte('created_at', since24h);
  const ipResult = ipHash
    ? await admin
        .from('auth_email_sends')
        .select('id', { count: 'exact', head: true })
        .eq('ip_hash', ipHash)
        .gte('created_at', since1h)
    : { count: 0, error: null };
  const ipHourly = ipResult.count;
  if (burstError || dailyError || ipResult.error) {
    console.error(
      'auth_email_sends count failed',
      burstError?.message ?? dailyError?.message ?? ipResult.error?.message
    );
    return json(
      500,
      {
        error: 'We could not send the email right now. Try again in a minute.',
        code: 'lookup_failed',
      },
      cors.headers
    );
  }

  if ((emailBurst ?? 0) >= 5 || (emailDaily ?? 0) >= 15 || (ipHourly ?? 0) >= 30) {
    return json(
      429,
      {
        error: 'Too many email codes were requested. Wait a few minutes, then try again.',
        code: 'rate_limited',
      },
      cors.headers
    );
  }

  const { data: userState, error: stateError } = await admin.rpc('auth_email_user_state', {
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
  const needsNewAccount = !userState || userState === 'none';
  if (needsNewAccount) {
    if (emailPurpose === 'recovery') {
      // Do not reveal whether an account exists.
      return json(200, { ok: true, sent: false }, cors.headers);
    }
    // Supabase rolls back the account when its own mailer fails. For a new
    // sign-up, create the account and the code here with the chosen password.
    if (emailPurpose !== 'signup' || password.length < 12) {
      return json(
        404,
        {
          error: 'No CountUp account uses this email. Create an account first.',
          code: 'user_not_found',
        },
        cors.headers
      );
    }
  }

  // Unconfirmed users get a signup confirmation code, so verifying it keeps
  // the password they chose. A magic link would clear that password in Supabase.
  const linkType =
    emailPurpose === 'recovery' ? 'recovery' : userState === 'confirmed' ? 'magiclink' : 'signup';
  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink(
    linkType === 'signup'
      ? {
          type: 'signup',
          email,
          password: needsNewAccount ? password : `${crypto.randomUUID()}Aa1!`,
          options: { redirectTo: APP_URL },
        }
      : { type: linkType, email, options: { redirectTo: APP_URL } }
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
  let subject: string;
  let html: string;

  if (emailPurpose === 'recovery') {
    if (!actionLink) {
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
      linkUrl: actionLink,
      outro:
        'If the button does not work, copy this link into your browser: ' +
        actionLink +
        ' - If you did not ask for this, you can ignore this email.',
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
    });
  } else {
    subject = 'Your CountUp sign-in code';
    html = buildEmailHtml({
      heading: 'Your CountUp sign-in code',
      intro: 'Enter this 6-digit code on the CountUp sign-in screen.',
      code,
      outro:
        'This code works once and ends in 1 hour. If you did not ask for this code, you can ignore this email.',
    });
  }

  const { error: recordError } = await admin.from('auth_email_sends').insert({
    email,
    purpose: emailPurpose,
    ip_hash: ipHash,
  });
  if (recordError) {
    // Fail closed (consistent with the SMS ledger): never send uncounted email.
    console.error('auth_email_sends insert failed', recordError.message);
    return json(
      500,
      {
        error: 'We could not send the email right now. Try again in a minute.',
        code: 'record_failed',
      },
      cors.headers
    );
  }

  const sent = await sendWithResend(resendKey, email, subject, html);
  if (!sent.ok) {
    console.error('send-auth-email Resend failed', sent.error);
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
});
