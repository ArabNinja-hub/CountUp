-- =============================================================================
-- CountUp lifecycle email reminders
-- =============================================================================
-- Stores one row per reminder sent to a shop owner, so each trial-ending,
-- expiry and payment email is sent only once. The daily job calls the
-- send-lifecycle-emails Edge Function, which sends mail through Resend.
--
-- Before the job can send mail:
--   1. Deploy the send-lifecycle-emails function.
--   2. Set function secrets RESEND_API_KEY and LIFECYCLE_CRON_SECRET.
--   3. Store the same cron secret in Supabase Vault as
--      countup_lifecycle_cron_secret.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.email_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  reminder_key text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, reminder_key)
);

ALTER TABLE public.email_reminders ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.email_reminders FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE public.email_reminders FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE public.email_reminders FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_reminders TO service_role;
  END IF;
END;
$$;

CREATE EXTENSION IF NOT EXISTS pg_net;

-- Daily reminder job at 08:00 UTC (10:00 Zambia time).
DO $$
DECLARE
  v_job bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    RETURN;
  END IF;

  SELECT jobid INTO v_job FROM cron.job WHERE jobname = 'countup-send-lifecycle-emails';
  IF v_job IS NOT NULL THEN
    PERFORM cron.unschedule(v_job);
  END IF;

  PERFORM cron.schedule(
    'countup-send-lifecycle-emails',
    '0 8 * * *',
    $cmd$
      SELECT net.http_post(
        url := 'https://upnhsfjpkocoaziwuptx.supabase.co/functions/v1/send-lifecycle-emails',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', COALESCE(
            (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'countup_lifecycle_cron_secret'),
            ''
          )
        ),
        body := '{}'::jsonb
      );
    $cmd$
  );
END;
$$;
