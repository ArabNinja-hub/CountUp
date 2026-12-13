-- Email-first shop ownership.
--
-- A shop is now owned by a verified email address, a verified phone number, or
-- both. Existing phone-only shops keep working unchanged. Email-only shops
-- store NULL in owner_phone and the lowercase address in owner_email.
--
-- The trial-abuse guard (`used_trial_phones`) keeps one opaque hash per owner
-- identity, so it needs no schema change here.

-- 1. New column: verified owner email (always stored lowercase and trimmed).
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS owner_email text;

-- 2. A shop no longer requires a phone number.
ALTER TABLE public.shops
  ALTER COLUMN owner_phone DROP NOT NULL;

-- 3. Email format guard (NULL is allowed; phone-only shops stay valid).
ALTER TABLE public.shops
  DROP CONSTRAINT IF EXISTS shops_owner_email_format;
ALTER TABLE public.shops
  ADD CONSTRAINT shops_owner_email_format CHECK (
    owner_email IS NULL
    OR (
      owner_email = lower(btrim(owner_email))
      AND char_length(owner_email) BETWEEN 3 AND 254
      AND owner_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    )
  );

-- 4. Every shop must keep at least one verified contact.
ALTER TABLE public.shops
  DROP CONSTRAINT IF EXISTS shops_owner_contact_required;
ALTER TABLE public.shops
  ADD CONSTRAINT shops_owner_contact_required CHECK (
    owner_phone IS NOT NULL OR owner_email IS NOT NULL
  );

-- 5. One shop per email address (case-insensitive), matching the phone rule.
CREATE UNIQUE INDEX IF NOT EXISTS shops_owner_email_unique
  ON public.shops (lower(owner_email))
  WHERE owner_email IS NOT NULL;

-- 6. Protect the new column from client-side writes, alongside owner_phone.
CREATE OR REPLACE FUNCTION public.protect_shop_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
      OR NEW.owner_phone IS DISTINCT FROM OLD.owner_phone
      OR NEW.owner_email IS DISTINCT FROM OLD.owner_email
      OR NEW.plan_status IS DISTINCT FROM OLD.plan_status
      OR NEW.plan_type IS DISTINCT FROM OLD.plan_type
      OR NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at
      OR NEW.plan_expiry_at IS DISTINCT FROM OLD.plan_expiry_at
      OR NEW.sales_access_until IS DISTINCT FROM OLD.sales_access_until
      OR NEW.pending_payment_id IS DISTINCT FROM OLD.pending_payment_id
      OR NEW.subscription_started_at IS DISTINCT FROM OLD.subscription_started_at
      OR NEW.subscription_payment_id IS DISTINCT FROM OLD.subscription_payment_id
      OR NEW.status_before_suspension IS DISTINCT FROM OLD.status_before_suspension
      OR NEW.is_deactivated IS DISTINCT FROM OLD.is_deactivated
      OR NEW.currency IS DISTINCT FROM OLD.currency
      OR NEW.last_server_contact_at IS DISTINCT FROM OLD.last_server_contact_at
      OR NEW.security_notice IS DISTINCT FROM OLD.security_notice
      OR NEW.security_notice_at IS DISTINCT FROM OLD.security_notice_at
      OR NEW.subscription_notice IS DISTINCT FROM OLD.subscription_notice
      OR NEW.subscription_notice_at IS DISTINCT FROM OLD.subscription_notice_at
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
      RAISE EXCEPTION 'Insufficient privilege to modify protected shop fields.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_shop_privileged_columns() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.protect_shop_privileged_columns() FROM anon;
  END IF;
END;
$$;
