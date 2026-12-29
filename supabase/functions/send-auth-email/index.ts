import { createClient } from 'npm:@supabase/supabase-js@2';
import { createSendAuthEmailHandler, type AuthEmailAdminClient } from './core.ts';

// Sends CountUp account emails through Resend instead of the Supabase mailer:
// - signup: 6-digit code to confirm a new account (and create it if needed)
// - signin: 6-digit code to sign in (CAPTCHA protected)
// - recovery: password reset link (CAPTCHA protected)
//
// This function is the only Turnstile verifier for signup, signin and
// recovery requests. The app skips Supabase's signInWithOtp and
// resetPasswordForEmail calls for those flows, so one token is checked once and
// only Resend sends the email. Password sign-in still uses Supabase CAPTCHA
// with its own fresh token. The codes and reset link are real Supabase values
// from admin.generateLink. Requests are rate limited per email and per IP in
// public.auth_email_sends.

Deno.serve(
  createSendAuthEmailHandler({
    env: {
      resendApiKey: Deno.env.get('RESEND_API_KEY') ?? '',
      supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
      serviceRoleKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      turnstileSecretKey: Deno.env.get('TURNSTILE_SECRET_KEY') ?? '',
      allowedOrigin: Deno.env.get('ALLOWED_ORIGIN') ?? '',
      appUrl: Deno.env.get('APP_URL') ?? undefined,
      fromEmail: Deno.env.get('EMAIL_FROM') ?? undefined,
      logoUrl: Deno.env.get('EMAIL_LOGO_URL') ?? undefined,
    },
    createAdmin: (url, key) =>
      createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      }) as unknown as AuthEmailAdminClient,
  })
);
