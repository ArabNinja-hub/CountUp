-- Business type for each shop.
--
-- Adds a per-shop business type so CountUp can adapt wording and optional
-- modules to the kind of business. Existing shops keep all their data and get
-- General Retail with business_type_confirmed = false. The app shows them a
-- small prompt to pick their type. Nothing is deleted or rewritten.
--
-- Security:
--   * Clients still cannot write these columns directly. The only write path
--     is public.set_shop_business_type(), which checks the shop owner.
--   * The new columns are added to the protected shop column trigger.

-- 1. Columns (additive, safe defaults).
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS business_type text NOT NULL DEFAULT 'general_retail',
  ADD COLUMN IF NOT EXISTS business_type_other text,
  ADD COLUMN IF NOT EXISTS business_type_confirmed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS business_type_updated_at timestamptz;

-- 2. Value checks.
ALTER TABLE public.shops
  DROP CONSTRAINT IF EXISTS shops_business_type_valid;
ALTER TABLE public.shops
  ADD CONSTRAINT shops_business_type_valid CHECK (
    business_type IN (
      'general_retail',
      'phone_electronics',
      'hardware_building',
      'grocery_supermarket',
      'automotive_spare_parts',
      'restaurant_takeaway',
      'salon_barbershop',
      'wholesale_distribution',
      'clothing_boutique',
      'pharmacy',
      'other'
    )
  );

ALTER TABLE public.shops
  DROP CONSTRAINT IF EXISTS shops_business_type_other_format;
ALTER TABLE public.shops
  ADD CONSTRAINT shops_business_type_other_format CHECK (
    (
      business_type = 'other'
      AND business_type_other IS NOT NULL
      AND char_length(btrim(business_type_other)) BETWEEN 1 AND 80
    )
    OR (
      business_type <> 'other'
      AND business_type_other IS NULL
    )
  );

-- 3. Protect the new columns from direct client writes.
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
      OR NEW.business_type IS DISTINCT FROM OLD.business_type
      OR NEW.business_type_other IS DISTINCT FROM OLD.business_type_other
      OR NEW.business_type_confirmed IS DISTINCT FROM OLD.business_type_confirmed
      OR NEW.business_type_updated_at IS DISTINCT FROM OLD.business_type_updated_at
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

-- 4. Owner-only change of business type. Finds the caller's shop by owner id,
--    so the same function works right after sign-up and later in Settings.
--    Works even when the plan has expired, because it is a shop setting.
DROP FUNCTION IF EXISTS public.set_shop_business_type(uuid, text, text);

CREATE OR REPLACE FUNCTION public.set_shop_business_type(
  p_business_type text,
  p_other text DEFAULT NULL
)
RETURNS public.shops
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_type text := pg_catalog.btrim(COALESCE(p_business_type, ''));
  v_other text := NULLIF(pg_catalog.btrim(COALESCE(p_other, '')), '');
  v_shop public.shops;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to change the business type.'
      USING ERRCODE = '42501', DETAIL = 'NOT_AUTHENTICATED';
  END IF;

  IF v_type NOT IN (
    'general_retail',
    'phone_electronics',
    'hardware_building',
    'grocery_supermarket',
    'automotive_spare_parts',
    'restaurant_takeaway',
    'salon_barbershop',
    'wholesale_distribution',
    'clothing_boutique',
    'pharmacy',
    'other'
  ) THEN
    RAISE EXCEPTION 'Choose a valid business type.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_BUSINESS_TYPE';
  END IF;

  IF v_type = 'other' THEN
    IF v_other IS NULL OR char_length(v_other) > 80 THEN
      RAISE EXCEPTION 'Tell us what kind of business you operate.'
        USING ERRCODE = '22023', DETAIL = 'INVALID_BUSINESS_TYPE_OTHER';
    END IF;
  ELSE
    v_other := NULL;
  END IF;

  UPDATE public.shops
     SET business_type = v_type,
         business_type_other = v_other,
         business_type_confirmed = true,
         business_type_updated_at = pg_catalog.now()
   WHERE owner_user_id = v_uid
     AND deleted_at IS NULL
   RETURNING * INTO v_shop;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found or not owned by caller.'
      USING ERRCODE = '42501', DETAIL = 'SHOP_OWNER_MISMATCH';
  END IF;

  RETURN v_shop;
END;
$$;

REVOKE ALL ON FUNCTION public.set_shop_business_type(text, text) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.set_shop_business_type(text, text) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION public.set_shop_business_type(text, text) TO authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.set_shop_business_type(text, text) TO service_role;
  END IF;
END;
$$;
