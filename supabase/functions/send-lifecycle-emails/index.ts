import { createClient } from 'npm:@supabase/supabase-js@2';

// Sends CountUp lifecycle emails through Resend: trial-ending reminders,
// subscription expiry reminders, expired notices and payment decisions.
// Runs from a daily pg_cron job with the x-cron-secret header.
// Each reminder is recorded in public.email_reminders so it is sent only once.

const FROM = 'CountUp <noreply@mycountup.com>';
const APP_URL = 'https://mycountup.com';
const DAY_MS = 86_400_000;
const BATCH_SIZE = 500;

type ShopRow = {
  id: string;
  name: string;
  owner_email: string | null;
  plan_status: string;
  plan_type: string | null;
  trial_ends_at: string | null;
  plan_expiry_at: string | null;
  subscription_started_at: string | null;
  is_deactivated: boolean | null;
};

type PaymentRow = {
  id: string;
  shop_id: string;
  status: 'approved' | 'rejected';
  reviewed_at: string | null;
  rejection_reason: string | null;
  subscription_expiry_at: string | null;
};

type Outgoing = {
  shopId: string;
  to: string;
  key: string;
  subject: string;
  html: string;
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function buildEmailHtml(input: {
  heading: string;
  paragraphs: string[];
  detailLabel?: string;
  detailValue?: string;
  ctaLabel?: string;
}): string {
  const paragraphs = input.paragraphs
    .map(
      (text) =>
        `<p style="margin:0 0 14px;color:#334155;font-size:15px;line-height:1.6;">${text}</p>`
    )
    .join('\n');
  const detail =
    input.detailLabel && input.detailValue
      ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0;"><tr><td style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:12px 16px;color:#064e3b;font-family:Arial,Helvetica,sans-serif;"><span style="display:block;font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:0.6px;color:#047857;">${escapeHtml(input.detailLabel)}</span><span style="display:block;margin-top:4px;font-size:16px;font-weight:bold;">${escapeHtml(input.detailValue)}</span></td></tr></table>`
      : '';
  const cta = input.ctaLabel
    ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0;"><tr><td style="background:#047857;border-radius:10px;"><a href="${APP_URL}" style="display:inline-block;padding:14px 24px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;">${escapeHtml(input.ctaLabel)}</a></td></tr></table>`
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
${paragraphs}
${detail}
${cta}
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

function shopNameHtml(shop: ShopRow): string {
  return escapeHtml(shop.name);
}

function buildReminder(shop: ShopRow, nowMs: number): Outgoing | null {
  if (!shop.owner_email || shop.is_deactivated) return null;
  const status = shop.plan_status;
  const to = shop.owner_email;
  const shopName = shopNameHtml(shop);

  if (status === 'trial' && shop.trial_ends_at) {
    const endMs = Date.parse(shop.trial_ends_at);
    if (!Number.isFinite(endMs)) return null;
    const dayKey = shop.trial_ends_at.slice(0, 10);
    if (endMs <= nowMs) {
      return {
        shopId: shop.id,
        to,
        key: `trial_ended:${dayKey}`,
        subject: 'Your CountUp free trial has ended',
        html: buildEmailHtml({
          heading: 'Your free trial has ended',
          paragraphs: [
            `Your 14-day free trial for ${shopName} ended on ${escapeHtml(formatDate(shop.trial_ends_at))}.`,
            'Your records are safe. You can still sign in, view and export them.',
            'Renew CountUp Pro for K99.99 per month to add or change records again.',
          ],
          detailLabel: 'Trial ended',
          detailValue: formatDate(shop.trial_ends_at),
          ctaLabel: 'Renew CountUp Pro',
        }),
      };
    }
    const daysLeft = Math.ceil((endMs - nowMs) / DAY_MS);
    if (daysLeft <= 7) {
      const stage = daysLeft <= 1 ? '1d' : daysLeft <= 3 ? '3d' : '7d';
      const when =
        daysLeft <= 1 ? 'tomorrow' : `in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
      return {
        shopId: shop.id,
        to,
        key: `trial_ending_${stage}:${dayKey}`,
        subject: `Your CountUp free trial ends ${when}`,
        html: buildEmailHtml({
          heading: `Your free trial ends ${when}`,
          paragraphs: [
            `Your 14-day free trial for ${shopName} ends on ${escapeHtml(formatDate(shop.trial_ends_at))}.`,
            'After it ends, your records stay safe. You can still sign in, view and export them.',
            'Renew CountUp Pro for K99.99 per month to keep adding and changing records.',
          ],
          detailLabel: 'Trial ends',
          detailValue: formatDate(shop.trial_ends_at),
          ctaLabel: 'Renew CountUp Pro',
        }),
      };
    }
    return null;
  }

  if ((status === 'active' || status === 'grace') && shop.plan_expiry_at) {
    const endMs = Date.parse(shop.plan_expiry_at);
    if (!Number.isFinite(endMs)) return null;
    const dayKey = shop.plan_expiry_at.slice(0, 10);
    if (endMs <= nowMs) {
      return {
        shopId: shop.id,
        to,
        key: `plan_expired:${dayKey}`,
        subject: 'Your CountUp plan has ended',
        html: buildEmailHtml({
          heading: 'Your CountUp plan has ended',
          paragraphs: [
            `Your CountUp Pro plan for ${shopName} ended on ${escapeHtml(formatDate(shop.plan_expiry_at))}.`,
            'Your records are safe. You can still sign in, view and export them.',
            'Renew CountUp Pro for K99.99 per month to add or change records again.',
          ],
          detailLabel: 'Plan ended',
          detailValue: formatDate(shop.plan_expiry_at),
          ctaLabel: 'Renew CountUp Pro',
        }),
      };
    }
    const daysLeft = Math.ceil((endMs - nowMs) / DAY_MS);
    if (daysLeft <= 7) {
      const stage = daysLeft <= 1 ? '1d' : daysLeft <= 3 ? '3d' : '7d';
      const when =
        daysLeft <= 1 ? 'tomorrow' : `in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
      return {
        shopId: shop.id,
        to,
        key: `plan_expiring_${stage}:${dayKey}`,
        subject: `Your CountUp plan ends ${when}`,
        html: buildEmailHtml({
          heading: `Your CountUp plan ends ${when}`,
          paragraphs: [
            `Your CountUp Pro plan for ${shopName} ends on ${escapeHtml(formatDate(shop.plan_expiry_at))}.`,
            'Renew for K99.99 per month to keep adding and changing records without a break.',
            'When the plan ends, your records stay safe and open in read-only mode.',
          ],
          detailLabel: 'Plan ends',
          detailValue: formatDate(shop.plan_expiry_at),
          ctaLabel: 'Renew CountUp Pro',
        }),
      };
    }
    return null;
  }

  if (status === 'expired') {
    const expiryRaw = shop.plan_expiry_at ?? shop.trial_ends_at;
    if (!expiryRaw) return null;
    const endMs = Date.parse(expiryRaw);
    if (!Number.isFinite(endMs) || endMs > nowMs) return null;
    // Do not send old expiry notices to shops that expired long before this job existed.
    if (nowMs - endMs > 14 * DAY_MS) return null;
    const dayKey = expiryRaw.slice(0, 10);
    const trialEnded = !shop.subscription_started_at;
    if (trialEnded) {
      return {
        shopId: shop.id,
        to,
        key: `trial_ended:${dayKey}`,
        subject: 'Your CountUp free trial has ended',
        html: buildEmailHtml({
          heading: 'Your free trial has ended',
          paragraphs: [
            `Your 14-day free trial for ${shopName} ended on ${escapeHtml(formatDate(expiryRaw))}.`,
            'Your records are safe. You can still sign in, view and export them.',
            'Renew CountUp Pro for K99.99 per month to add or change records again.',
          ],
          detailLabel: 'Trial ended',
          detailValue: formatDate(expiryRaw),
          ctaLabel: 'Renew CountUp Pro',
        }),
      };
    }
    return {
      shopId: shop.id,
      to,
      key: `plan_expired:${dayKey}`,
      subject: 'Your CountUp plan has ended',
      html: buildEmailHtml({
        heading: 'Your CountUp plan has ended',
        paragraphs: [
          `Your CountUp Pro plan for ${shopName} ended on ${escapeHtml(formatDate(expiryRaw))}.`,
          'Your records are safe. You can still sign in, view and export them.',
          'Renew CountUp Pro for K99.99 per month to add or change records again.',
        ],
        detailLabel: 'Plan ended',
        detailValue: formatDate(expiryRaw),
        ctaLabel: 'Renew CountUp Pro',
      }),
    };
  }

  return null;
}

function buildPaymentEmail(payment: PaymentRow, shop: ShopRow): Outgoing | null {
  if (!shop.owner_email) return null;
  const to = shop.owner_email;
  const shopName = shopNameHtml(shop);
  if (payment.status === 'approved') {
    const expiry = payment.subscription_expiry_at;
    return {
      shopId: shop.id,
      to,
      key: `payment_approved:${payment.id}`,
      subject: 'Your CountUp payment is approved',
      html: buildEmailHtml({
        heading: 'Your payment is approved',
        paragraphs: [
          `We approved your payment for ${shopName}. CountUp Pro is active${
            expiry ? ` until ${escapeHtml(formatDate(expiry))}` : ''
          }.`,
          'You can add and change records again. Thank you for using CountUp.',
        ],
        detailLabel: expiry ? 'Plan active until' : 'Status',
        detailValue: expiry ? formatDate(expiry) : 'Approved',
        ctaLabel: 'Open CountUp',
      }),
    };
  }
  const reason = (payment.rejection_reason ?? '').trim();
  return {
    shopId: shop.id,
    to,
    key: `payment_rejected:${payment.id}`,
    subject: 'Your CountUp payment was not approved',
    html: buildEmailHtml({
      heading: 'Your payment was not approved',
      paragraphs: [
        `We could not approve your payment for ${shopName}.`,
        reason ? `Reason: ${escapeHtml(reason)}` : 'Check your payment details and try again.',
        'Open CountUp to check the details and submit the payment again.',
      ],
      detailLabel: 'Status',
      detailValue: 'Not approved',
      ctaLabel: 'Open CountUp',
    }),
  };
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
  if (req.method !== 'POST') {
    return json(405, { error: 'Method not allowed.' });
  }

  const expected = Deno.env.get('LIFECYCLE_CRON_SECRET') ?? '';
  const provided = req.headers.get('x-cron-secret') ?? '';
  if (!expected || provided.length !== expected.length || provided !== expected) {
    return json(401, { error: 'Unauthorized.' });
  }

  const resendKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!resendKey || !supabaseUrl || !serviceRoleKey) {
    return json(500, { error: 'Email sender is not configured.' });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const nowMs = Date.now();

  // Load all shops with an owner email and the fields needed for reminders.
  const shops: ShopRow[] = [];
  for (let from = 0; ; from += BATCH_SIZE) {
    const { data, error } = await admin
      .from('shops')
      .select(
        'id, name, owner_email, plan_status, plan_type, trial_ends_at, plan_expiry_at, subscription_started_at, is_deactivated'
      )
      .not('owner_email', 'is', null)
      .range(from, from + BATCH_SIZE - 1);
    if (error) {
      return json(500, { error: `Could not load shops: ${error.message}` });
    }
    const rows = (data ?? []) as ShopRow[];
    shops.push(...rows);
    if (rows.length < BATCH_SIZE) break;
  }
  const shopById = new Map(shops.map((shop) => [shop.id, shop] as const));

  const candidates: Outgoing[] = [];
  for (const shop of shops) {
    const reminder = buildReminder(shop, nowMs);
    if (reminder) candidates.push(reminder);
  }

  // Payment decisions reviewed in the last 3 days.
  const sinceIso = new Date(nowMs - 3 * DAY_MS).toISOString();
  const { data: paymentRows, error: paymentError } = await admin
    .from('subscription_payments')
    .select('id, shop_id, status, reviewed_at, rejection_reason, subscription_expiry_at')
    .in('status', ['approved', 'rejected'])
    .gte('reviewed_at', sinceIso);
  if (paymentError) {
    return json(500, { error: `Could not load payments: ${paymentError.message}` });
  }
  for (const payment of (paymentRows ?? []) as PaymentRow[]) {
    const shop = shopById.get(payment.shop_id);
    if (!shop) continue;
    const outgoing = buildPaymentEmail(payment, shop);
    if (outgoing) candidates.push(outgoing);
  }

  let sent = 0;
  let skipped = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const item of candidates) {
    const { data: already } = await admin
      .from('email_reminders')
      .select('id')
      .eq('shop_id', item.shopId)
      .eq('reminder_key', item.key)
      .maybeSingle();
    if (already) {
      skipped += 1;
      continue;
    }

    const result = await sendWithResend(resendKey, item.to, item.subject, item.html);
    if (!result.ok) {
      failed += 1;
      if (errors.length < 10) errors.push(`${item.key}: ${result.error}`);
      continue;
    }

    const { error: insertError } = await admin
      .from('email_reminders')
      .insert({ shop_id: item.shopId, reminder_key: item.key });
    if (insertError && insertError.code !== '23505') {
      errors.push(`${item.key}: sent but could not be recorded (${insertError.message})`);
    }
    sent += 1;
  }

  return json(200, {
    ok: true,
    checked_shops: shops.length,
    candidates: candidates.length,
    sent,
    skipped,
    failed,
    errors,
  });
});
